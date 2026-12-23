<template>
    <section class="templates border rounded-3 bg-white p-3 mb-3">
        <div v-if="error" class="alert alert-danger py-2" role="alert">{{ error }}</div>
        <template v-if="listing">
            <header class="d-flex align-items-center justify-content-between gap-2 flex-wrap mb-3">
                <h1 class="h5 mb-0">Шаблоны <span class="text-secondary">{{ rows.length }}</span></h1>
                <RouterLink class="btn btn-sm btn-outline-primary" :to="{name:'template-create'}"><i class="bi bi-plus-lg"></i> Добавить шаблон</RouterLink>
            </header>
            <p v-if="busy" class="text-secondary">Загрузка шаблонов…</p>
            <p v-else-if="!rows.length && !error" class="text-secondary mb-0">Пока нет шаблонов. Добавьте первый документ Word.</p>
            <table v-else-if="rows.length" class="table table-sm table-hover align-middle mb-0">
                <thead class="table-light"><tr><th>№</th><th>Наименование</th><th>Дата добавления</th><th>Добавил</th><th class="text-end">Действия</th></tr></thead>
                <tbody>
                    <tr v-for="(row,i) in rows" :key="row.ID">
                        <td>{{ i+1 }}</td>
                        <td><RouterLink :to="link(row)">{{ row.name }}</RouterLink></td>
                        <td>{{ new Date(row.CreatedAt).toLocaleDateString('ru-RU') }}</td>
                        <td>{{ row.author }}</td>
                        <td class="text-end">
                            <div class="dropdown">
                                <button class="btn btn-sm border-0 bg-transparent text-secondary" data-bs-toggle="dropdown" aria-label="Действия" aria-expanded="false"><i class="bi bi-three-dots-vertical"></i></button>
                                <div class="dropdown-menu dropdown-menu-end shadow-sm">
                                    <RouterLink class="dropdown-item" :to="link(row)">Открыть</RouterLink>
                                    <button class="dropdown-item" @click="download(row)">Скачать оригинал Word</button>
                                    <template v-if="row.author_id===user">
                                        <RouterLink class="dropdown-item" :to="{...link(row),query:{replace:1}}">Заменить файл</RouterLink>
                                        <button class="dropdown-item text-danger" @click="remove(row)">Удалить</button>
                                    </template>
                                </div>
                            </div>
                        </td>
                    </tr>
                </tbody>
            </table>
        </template>
        <template v-else>
            <header class="d-flex align-items-center gap-2 mb-3 flex-wrap">
                <RouterLink class="btn btn-sm btn-light text-primary" aria-label="К шаблонам" :to="{name:'document-templates'}"><i class="bi bi-arrow-left"></i></RouterLink>
                <h1 class="h5 flex-grow-1 mb-0">{{ creating?'Добавление шаблона':editing?'Замена файла':item?.name }}</h1>
                <button v-if="editing" class="btn btn-primary btn-sm" :disabled="busy || !ready || !name.trim()" @click="save"><i class="bi bi-check-lg"></i> Сохранить</button>
                <button v-else-if="item" class="btn btn-sm btn-outline-primary" @click="download(item)"><i class="bi bi-download"></i> Скачать Word</button>
            </header>
            <div v-if="editing" class="d-flex align-items-end flex-wrap gap-2 mb-3">
                <label class="flex-grow-1 fw-semibold">Наименование шаблона
                    <input v-model="name" class="form-control form-control-sm mt-1" :disabled="busy" maxlength="200">
                </label>
                <input ref="picker" hidden type="file" accept=".docx" @change="upload($event.target.files[0]);$event.target.value=''">
                <button class="btn btn-sm btn-outline-primary" :disabled="busy" @click="picker.click()"><i class="bi bi-upload"></i> {{ original?'Заменить файл':'Загрузить шаблон' }}</button>
            </div>
            <div v-if="busy" class="text-center bg-light p-5 rounded-3" role="status"><span class="spinner-border spinner-border-sm text-primary me-2"></span>{{ busy }}</div>
            <button v-else-if="editing && !original" class="drop w-100 rounded-3 p-5" :class="{over}" @click="picker.click()" @dragover.prevent="over=true" @dragleave="over=false" @drop.prevent="over=false;upload($event.dataTransfer.files[0])">
                <svg width="48" height="56" viewBox="0 0 48 56" aria-hidden="true"><path fill="#fff" stroke="#2158ac" stroke-width="2" d="M10 2h24l12 12v40H10Z"/><path fill="#bed7ff" d="M33 3v13h12Z"/><rect y="16" width="32" height="30" rx="4" fill="#185abd"/><path d="M6 22l5 17 5-13 5 13 5-17" stroke="white" fill="none" stroke-width="3"/></svg>
                <strong class="d-block mt-3">Перетащите шаблон Word сюда или выберите файл</strong>
                <span class="text-secondary">DOCX до 16 МБ</span>
            </button>
            <WordPages v-else-if="original" :key="revision" :source="original" :actions="actions" :field-names="fieldNames"
                :marks="marks" :can-assign="creating || item?.author_id===user" :save-actions="saveActions" @ready="onReady"/>
        </template>
    </section>
</template>

<script setup>
import {onMounted,onBeforeUnmount,ref,shallowRef} from 'vue'
import {useRoute,useRouter} from 'vue-router'
import api from '../../api'
import WordPages from './WordPages.vue'

const route=useRoute(), router=useRouter()
const listing=route.name==='document-templates', creating=route.name==='template-create'
const editing=creating || route.query.replace==='1'
const root='/word-templates', path=root+'/'+route.params.templateId
const link=row=>({name:'template-view',params:{templateId:row.ID}})
const rows=ref([]), user=ref(), item=ref(), picker=ref(), name=ref(''), over=ref(false)
const busy=ref(''), error=ref(''), original=shallowRef(), ready=ref(false), revision=ref(0)
const actions=ref({})
const fieldNames=ref({})
const marks=ref({})
// При замене оставляем назначения только для совпавших обозначений.
function onReady(names){
    actions.value=Object.fromEntries(names.filter(key=>Object.hasOwn(actions.value,key)).map(key=>[key,actions.value[key]]))
    fieldNames.value=Object.fromEntries(Object.entries(fieldNames.value).filter(([key])=>Object.hasOwn(actions.value,key)))
    ready.value=true
}
async function saveActions(next,labels,nextMarks=marks.value){
    if(!editing){
        const {data}=await api.patch(path+'/actions',{actions:next,field_names:labels,marks:nextMarks,version:item.value.UpdatedAt},{signal})
        item.value=data
    }
    actions.value=next
    fieldNames.value=labels
    marks.value=nextMarks
}
const controller=new AbortController(), signal=controller.signal
onBeforeUnmount(()=>controller.abort())

async function run(message,action){
    if(busy.value)return
    busy.value=message
    error.value=''
    try { await action() }
    catch(e){
        const body=e.response?.data
        const msg=body instanceof Blob ? await body.text() : body
        error.value=typeof msg==='string' && msg.length<300 ? msg : 'Не удалось выполнить операцию. Проверьте подключение и повторите попытку.'
    } finally {busy.value=''}
}
onMounted(()=>{
    if(creating)return
    run('Загрузка…',async()=>{
        const {data}=await api.get(listing?root:path,{signal})
        user.value=data.user
        if(listing){rows.value=data.items;return}
        item.value=data.item
        actions.value=data.item.actions || {}
        for(const [key,action] of Object.entries(actions.value)){
            if(action==='user.login')delete actions.value[key]
            else if(action==='user.input')actions.value[key]='system.input'
            else if(action.startsWith('user.'))actions.value[key]=action.replace('user.','employee.')
        }
        fieldNames.value=data.item.field_names || {}
        marks.value=data.item.marks || {}
        name.value=data.item.name
        if(!editing)original.value=(await api.get(path+'/word',{responseType:'blob',signal})).data
    })
})
// Несохранённые файлы живут только до ухода со страницы.
function upload(file){
    if(!file || busy.value)return
    if(!/\.docx$/i.test(file.name) || file.size>16*1024*1024){
        error.value='Выберите DOCX размером до 16 МБ'
        return
    }
    error.value=''
    if(creating && (!name.value || name.value===original.value?.name.slice(0,-5)))name.value=file.name.slice(0,-5).slice(0,200)
    ready.value=false
    original.value=file
    revision.value++
}
function save(){
    run('Сохраняем шаблон…',async()=>{
        const form=new FormData()
        form.append('name',name.value.trim())
        form.append('word',original.value)
        form.append('actions',JSON.stringify(actions.value))
        form.append('field_names',JSON.stringify(fieldNames.value))
        form.append('marks',JSON.stringify(marks.value))
        if(creating)await api.post(root,form,{signal})
        else await api.put(path,form,{signal})
        if(!signal.aborted)await router.push({name:'document-templates'})
    })
}
function download(row){
    run('Скачиваем файл…',async()=>{
        const {data}=await api.get(root+'/'+row.ID+'/word',{responseType:'blob',signal})
        const a=document.createElement('a')
        a.href=URL.createObjectURL(data)
        a.download=row.original
        a.click()
        setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    })
}
function remove(row){
    if(!confirm('Удалить шаблон «'+row.name+'»?'))return
    run('Удаляем шаблон…',async()=>{
        await api.delete(root+'/'+row.ID,{signal})
        rows.value=rows.value.filter(r=>r.ID!==row.ID)
    })
}
</script>

<style scoped>
.templates,.dropdown-item{font-size:13px}
h1,td{overflow-wrap:anywhere;min-width:0}
td,th{padding:.5rem}
.drop{background:#f8f9fa;border:1px dashed #adb5bd;color:#212529}
.drop:hover,.drop.over{border-color:var(--bs-primary);background:#eff6ff}
.drop>*{pointer-events:none}
@media(max-width:680px){
    thead,td:first-child{display:none}
    table,tbody{display:block}
    tr{display:grid;grid-template-columns:1fr 1fr auto;border-bottom:1px solid var(--bs-border-color)}
    td{border:0;padding:.3rem}
    td:nth-child(2){grid-column:1/3}
    td:last-child{grid-column:3;grid-row:1/3;align-self:center}
}
</style>
