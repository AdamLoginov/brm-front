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
                        <td>{{ i+1 }}</td>
                        <td><button type="button" class="btn btn-link p-0 border-0 text-start fw-semibold document-link" aria-haspopup="dialog" @click="viewDocument(row)">{{ row.name }}</button></td>
                        <td>{{ row.template }}</td>
                        <td>{{ new Date(row.CreatedAt).toLocaleString('ru-RU') }}</td>
                        <td class="text-end">
                            <div class="dropdown">
                                <button class="btn btn-sm border-0 bg-transparent text-secondary" data-bs-toggle="dropdown" data-bs-config='{"popperConfig":{"strategy":"fixed"}}'
                                    :aria-label="'Действия с документом «'+row.name+'»'" aria-expanded="false">
                                    <i class="bi bi-three-dots-vertical"></i>
                                </button>
                                <div class="dropdown-menu dropdown-menu-end shadow-sm">
                                    <button class="dropdown-item" :disabled="downloading===row.ID" @click="download(row)"><i class="bi bi-download me-2"></i>Скачать Word</button>
                                    <button class="dropdown-item" @click="edit(row)"><i class="bi bi-pencil me-2"></i>Изменить</button>
                                    <button class="dropdown-item" :disabled="copying" @click="copyDocument(row)"><i class="bi bi-files me-2"></i>Сделать копию</button>
                                    <hr class="dropdown-divider">
                                    <button class="dropdown-item text-danger" @click="manage(row)"><i class="bi bi-trash me-2"></i>Удалить</button>
                                </div>
                            </div>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
    </section>
    <WorkOrderDialog v-if="viewer" wide :title="viewer.name" icon="bi-file-earmark-word" @close="closeViewer">
        <div v-if="viewer.error" class="alert alert-danger mb-0" role="alert">{{ viewer.error }}</div>
        <WordPages v-else-if="viewer.file" :source="viewer.file" read-only/>
        <div v-else class="text-center text-secondary p-4" role="status">Открываем документ…</div>
    </WorkOrderDialog>
    <WorkOrderDialog v-if="active" title="Удалить документ?" :busy="saving" @close="dismiss">
        <div v-if="actionError" class="alert alert-danger" role="alert">{{ actionError }}</div>
        <p class="mb-0 text-break">Документ «{{ active.name }}» будет удалён из списка. Шаблон сохранится.</p>
        <template #footer>
            <button class="btn btn-sm btn-outline-secondary" :disabled="saving" @click="dismiss">Отмена</button>
            <button class="btn btn-sm btn-danger" :disabled="saving" @click="applyAction">Удалить</button>
        </template>
    </WorkOrderDialog>
    <WorkOrderDialog v-if="opened" wide :title="editing?'Изменить документ':'Новый документ'" :icon="editing?'bi-pencil':'bi-file-earmark-plus'" :busy="saving" @close="close">
        <div class="row g-3">
            <div class="col-lg-4">
                <fieldset class="d-grid gap-3" :disabled="saving">
                    <div v-if="editing">Шаблон
                        <input class="form-control form-control-sm mt-1" :value="editing.template" disabled>
                    </div>
                    <div v-else>Шаблон
                        <MultiSelect class="mt-1" :options="templates" value-key="ID" label-key="name"
                            :multiple="false" portal plain-selection searchable :disabled="saving || !templates.length"
                            placeholder="Выберите шаблон" search-placeholder="Поиск по названию шаблона"
                            :model-value="selected===null?[]:[selected]" @update:model-value="selectTemplate"/>
                    </div>
                    <template v-if="item">
                        <label>Название документа
                            <input v-model="name" class="form-control form-control-sm mt-1" maxlength="150">
                        </label>
                        <div v-if="editing && !restored" class="alert alert-secondary small mb-0">
                            Для этого документа сохранён готовый файл Word. Можно изменить название или заменить файл.
                        </div>
                        <label v-if="editing && !restored">Заменить файл целиком (необязательно)
                            <input type="file" accept=".docx" class="form-control form-control-sm mt-1" @change="replacement=$event.target.files[0]">
                        </label>
                        <div v-if="needsEmployee">
                            <div class="fw-semibold mb-1">Сотрудник</div>
                            <WordEmployeePreview :key="item.ID" filling :initial-id="restored?.person?.employeeId" @values="employee=$event"/>
                        </div>
                        <div v-if="inputs.length" class="border-top pt-3 d-grid gap-2">
                            <strong>Данные документа</strong>
                            <template v-for="field in inputs" :key="field.key">
                                <WordDateInput v-if="field.group" v-model="form[field.key]" :label="field.label" required
                                    :format="formats[field.group] || dates.get(field.group).format" @update:format="formats[field.group]=$event"/>
                                <label v-else class="text-break">{{ field.label }}
                                    <input v-model="form[field.key]" :type="field.date?'date':'text'" maxlength="1000" required class="form-control form-control-sm mt-1">
                                </label>
                            </template>
                        </div>
                        <WordTableRows v-for="table in tables" :key="table.id" :table="table" @add="addRow(table)"/>
                        <div v-if="missing" class="text-danger" role="alert">{{ missing }}</div>
                    </template>
                </fieldset>
            </div>
            <div class="col-lg-8">
                <div v-if="pending" class="p-4 text-secondary" role="status">Загрузка…</div>
                <WordPages v-else-if="source" ref="preview" :initial-photos="initialPhotos" :initial-offsets="restored?.offsets" :source="source" :actions="item.actions" :values="values"
                    :field-names="item.field_names || {}" :table-values="tableValues" :row-photos="rowPhotos" @tables="initTables"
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
                {{ saving?'Сохранение…':editing?'Сохранить изменения':'Создать документ' }}
            </button>
        </template>
    </WorkOrderDialog>
</template>

<script setup>
import {computed,onMounted,onBeforeUnmount,ref,shallowRef} from 'vue'
import {formSnapshot,savedPhotos,releasePhotos} from './wordDocumentEdit.js'
import api from '../../api'
import WordTableRows from './WordTableRows.vue'
import MultiSelect from '../MultiSelect.vue'
import WordDateInput from './WordDateInput.vue'
import {dateGroups,datePart,datePiece} from './wordDateParts.js'
import WordPages from './WordPages.vue'
import WordEmployeePreview from './WordEmployeePreview.vue'
import WorkOrderDialog from './Agreement/WorkOrderDialog.vue'
import {makeDocument} from './makeWordDocument.js'

const root='/word-documents'
const rows=ref([]),templates=ref([]),error=ref(''),failure=ref(''),loading=ref(true)
const opened=ref(false),saving=ref(false),pending=ref(false),downloading=ref(null)
const selected=ref(null),item=ref(null),source=shallowRef(null),preview=ref(null)
const employee=ref(null),name=ref(''),form=ref(Object.create(null)),fields=ref(null)
const editing=ref(null),restored=shallowRef(null),initialPhotos=shallowRef(null),replacement=shallowRef(null)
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
    editing.value=restored.value=initialPhotos.value=replacement.value=null
    source.value=item.value=employee.value=selected.value=fields.value=null
    tables.value=[]
    form.value=Object.create(null)
    formats.value={}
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
async function edit(row){
    opened.value=true
    pending.value=true
    editing.value=row
    request=new AbortController()
    const {signal}=request
    const path=root+'/'+row.ID
    const file=async suffix=>(await api.get(path+suffix,{responseType:'blob',signal})).data
    try{
        const {data}=await api.get(path+'/edit',{signal})
        if(signal.aborted)return
        const {state,item:record}=data
        Object.assign(row,record)
        name.value=record.name
        if(state?.version===2){
            const original=await file('/source')
            const photos=await savedPhotos(state,file)
            if(signal.aborted){
                releasePhotos(photos)
                return
            }
            initialPhotos.value=photos
            restored.value=state
            employee.value=state.person
            formats.value={...state.formats}
            form.value=Object.assign(Object.create(null),state.form)
            item.value=state.template
            source.value=original
        }else{
            const original=await file('/word')
            if(signal.aborted)return
            item.value={actions:{}}
            source.value=original
        }
    }catch{
        if(!signal.aborted)failure.value='Не удалось открыть документ для изменения.'
    }finally{if(!signal.aborted)pending.value=false}
}
async function selectTemplate([id]){
    if(!id || (id===selected.value && (item.value || pending.value)))return
    selected.value=id
    request?.abort()
    request=new AbortController()
    const {signal}=request
    item.value=source.value=employee.value=fields.value=null
    tables.value=[]
    form.value=Object.create(null)
    formats.value={}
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
const tables=ref([])
let rowId=0
function addRow(table){
    const input=Object.fromEntries(table.columns.map(c=>[c.key,c.initial]))
    table.rows.push({id:++rowId,input,selection:[]})
}
function initTables(groups){
    tables.value=groups.map(group=>({...group,rows:[]}))
    for(const table of tables.value){
        const saved=restored.value?.rows[table.id]
        if(saved?.length)table.rows=saved.map((row,i)=>{
            const photo=table.columns.find(c=>c.photo)
            const key=photo && (restored.value.tableValues?.[table.id]?.[i]?.[photo.key] || photo.key)
            const image=key && initialPhotos.value?.get(key)
            const selection=row.selection.length || !image?[...row.selection]:[restored.value.person?.employeeId].filter(Boolean)
            return {id:++rowId,input:{...row.input},selection,photo:image}
        })
        else addRow(table)
    }
}
const tableKeys=computed(()=>new Set(tables.value.flatMap(table=>table.columns.map(c=>c.key))))
const photoSlot=(table,i)=>'photo:row:'+table.id+':'+i
const rowPhotos=computed(()=>{
    const result=new Map()
    for(const table of tables.value)table.rows.forEach((row,i)=>{
        if(row.photo)result.set(photoSlot(table,i),row.photo)
    })
    return result
})
const tableValues=computed(()=>Object.fromEntries(tables.value.map(table=>[
    table.id,table.rows.map((row,i)=>Object.fromEntries(table.columns.map(c=>{
        if(c.photo)return [c.key,photoSlot(table,i)]
        const text=String(row.input[c.key]??'').trim()
        return [c.key,c.auto?String(i+1):c.date?text.split('-').reverse().join('.'):text]
    })))
])))
const tablesReady=computed(()=>tables.value.every(t=>t.rows.length && t.rows.every(row=>
    !row.loading && t.columns.every(c=>c.photo?!!row.photo:c.auto||c.initial||String(row.input[c.key]??'').trim())
)))
function action(key){
    const map=item.value?.actions
    const a=map && Object.hasOwn(map,key)?map[key]:'system.input'
    if(a==='user.input' || a==='user.login')return 'system.input'
    return a.replace(/^user\./,'employee.')
}
const peopleFields=computed(()=>(fields.value || []).filter(key=>!datePart(key)&&!tableKeys.value.has(key)&&action(key).startsWith('employee.')))
const needsEmployee=computed(()=>!!peopleFields.value.length)
const textFields=computed(()=>(fields.value || []).filter(key=>!tableKeys.value.has(key)&&!key.startsWith('photo:')))
const missing=computed(()=>{
    if(!employee.value)return ''
    if(peopleFields.value.some(key=>!key.startsWith('photo:') && !Object.hasOwn(employee.value,action(key))))return 'Нет доступа к части данных сотрудника.'
    return ''
})
const formats=ref({})
const dates=computed(()=>dateGroups(textFields.value,item.value?.actions,item.value?.field_names))
const inputs=computed(()=>textFields.value.filter(key=>{
    const info=datePart(key)
    return info?dates.value.get(info.group).keys[0]===key:action(key).startsWith('system.')
}).map(key=>{
    const info=datePart(key)
    if(info)return {key,group:info.group,label:dates.value.get(info.group).label||'Дата '+info.group.slice(1)}
    const names=item.value.field_names
    const date=action(key)==='system.date'
    return {key,date,label:names && Object.hasOwn(names,key)?names[key]:(date?'Дата':'Поле')+' {{'+key+'}}'}
}))
const values=computed(()=>Object.fromEntries(textFields.value.map(key=>{
    const info=datePart(key)
    if(info){
        const group=dates.value.get(info.group)
        return [key,datePiece(form.value[group.keys[0]],info.part,formats.value[info.group]||group.format)||'{{'+key+'}}']
    }
    const a=action(key)
    let value=form.value[key]
    if(a.startsWith('employee.'))value=employee.value?.[a]
    if(a==='system.date' && value)value=value.split('-').reverse().join('.')
    return [key,value?.trim() || '{{'+key+'}}']
})))
const canCreate=computed(()=>name.value.trim() && ((editing.value && !restored.value && item.value) || (fields.value!==null && tablesReady.value && !missing.value &&
    (!needsEmployee.value || employee.value) && inputs.value.every(f=>form.value[f.key]?.trim()))))
async function create(){
    if(saving.value || !canCreate.value)return
    saving.value=true
    failure.value=''
    try{
        const payload=new FormData()
        payload.append('name',name.value.trim())
        payload.append('version',editing.value?.UpdatedAt || item.value.UpdatedAt)
        if(!editing.value)payload.append('template_id',item.value.ID)
        if(editing.value && !restored.value){
            if(replacement.value)payload.append('word',replacement.value)
        }else{
            const {offsets,photos}=preview.value.documentImages()
            const snapshot=formSnapshot(item.value,form.value,formats.value,tables.value,employee.value,peopleFields.value.map(action))
            payload.append('state',JSON.stringify({...snapshot,offsets,photos:[...photos.keys()],values:values.value,tableValues:tableValues.value}))
            for(const image of photos.values()){
                const file=await fetch(image.src)
                if(!file.ok)throw Error('Не удалось сохранить фотографию.')
                payload.append('photos',await file.blob(),'photo')
            }
        }
        if(editing.value){
            const {data}=await api.put(root+'/'+editing.value.ID,payload)
            Object.assign(editing.value,data)
        }else{
            const {data}=await api.post(root,payload)
            rows.value.unshift(data)
        }
        error.value=''
        saving.value=false
        close()
    }catch(e){
        const message=e.response?.data
        failure.value=typeof message==='string' && message.length<250?message:e.message || 'Не удалось сохранить документ.'
    }finally{saving.value=false}
}
const active=ref(null),actionError=ref('')
function manage(row){
    active.value=row
    actionError.value=''
    error.value=''
}
function dismiss(){
    if(!saving.value)active.value=null
}
async function applyAction(){
    if(saving.value || !active.value)return
    const row=active.value,url=root+'/'+row.ID
    saving.value=true
    try{
        await api.delete(url)
        rows.value=rows.value.filter(item=>item.ID!==row.ID)
        active.value=null
    }catch(e){
        actionError.value=typeof e.response?.data==='string'?e.response.data:'Не удалось сохранить изменения.'
    }finally{saving.value=false}
}
const copying=ref(false)
async function copyDocument(row){
    if(copying.value)return
    copying.value=true
    error.value=''
    try{
        const {data}=await api.post(root+'/'+row.ID+'/copy')
        rows.value.unshift(data)
    }catch{
        error.value='Не удалось создать копию документа. Обновите список и повторите попытку.'
    }finally{copying.value=false}
}
async function filledDocument(row,signal){
    const path=root+'/'+row.ID
    const {data:{state,item:record}}=await api.get(path+'/edit',{signal})
    const file=async suffix=>(await api.get(path+suffix,{responseType:'blob',signal})).data
    if(state?.version!==2)return {record,data:await file('/word')}
    const original=await file('/source')
    const photos=await savedPhotos(state,file)
    try{
        const data=await makeDocument(original,state.values,state.offsets,photos,state.tableValues)
        return {record,data}
    }finally{releasePhotos(photos)}
}
const viewer=shallowRef(null)
let viewRequest
function closeViewer(){
    viewRequest?.abort()
    viewer.value=null
}
onBeforeUnmount(closeViewer)
async function viewDocument(row){
    viewRequest?.abort()
    viewRequest=new AbortController()
    const {signal}=viewRequest
    viewer.value={name:row.name}
    try{
        const {record,data}=await filledDocument(row,signal)
        if(!signal.aborted)viewer.value={name:record.name,file:data}
    }catch{
        if(!signal.aborted)viewer.value={name:row.name,error:'Не удалось открыть документ.'}
    }
}
async function download(row){
    error.value=''
    downloading.value=row.ID
    try{
        const {record,data}=await filledDocument(row)
        const link=document.createElement('a')
        link.href=URL.createObjectURL(data)
        link.download=record.name+'.docx'
        link.click()
        setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    }catch{error.value='Не удалось скачать документ.'}
    finally{downloading.value=null}
}
</script>

<style scoped>
.documents,.dropdown-item{font-size:13px}
.document-link{font-size:inherit;overflow-wrap:anywhere}
td,th{padding:.5rem}
td:nth-child(2),td:nth-child(3){min-width:9rem;overflow-wrap:anywhere}
</style>
