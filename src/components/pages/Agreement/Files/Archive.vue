<template>
<section class="border rounded-3 bg-white p-3 archive">
    <header class="d-flex flex-wrap gap-2 align-items-center mb-3">
        <h1 class="me-auto mb-0 fs-5 fw-semibold">Документы <span class="text-secondary">{{ rows.length }}</span></h1>
        <button v-if="state.manage" class="btn btn-sm btn-outline-secondary" @click="open('categories')"><i class="bi bi-folder2-open me-1"></i>Категории</button>
        <button class="btn btn-sm btn-outline-primary" :disabled="loading || !state.extensions" @click="open('upload')"><i class="bi bi-plus-lg"></i> Загрузить</button>
    </header>
    <div v-if="error" class="alert alert-danger py-2">{{ error }} <button class="btn btn-sm btn-link" @click="load">Обновить</button></div>
    <div class="filters mb-3">
        <input v-model="query" type="search" class="form-control form-control-sm" placeholder="Поиск по наименованию" aria-label="Наименование">
        <select v-model="format" aria-label="Формат" class="form-select form-select-sm">
            <option value="">Все форматы</option><option v-for="f in formats" :key="f" :value="f">{{ f.toUpperCase() }}</option>
        </select>
        <select v-model="author" class="form-select form-select-sm" aria-label="Автор загрузки">
            <option value="">Все авторы</option><option v-for="u in authors" :key="u">{{ u }}</option>
        </select>
        <label>С <input v-model="from" type="date" class="form-control form-control-sm" :max="to"></label>
        <label>по <input v-model="to" type="date" class="form-control form-control-sm" :min="from"></label>
        <button class="btn btn-sm btn-outline-secondary" @click="reset">Сбросить</button>
    </div>
    <div v-if="loading" role="status">Загрузка…</div>
    <div v-else-if="state.extensions" class="workspace">
        <aside>
            <select v-model="folder" class="form-select form-select-sm d-lg-none" aria-label="Категория">
                <option v-for="c in tree" :key="c.ID" :value="c.ID">{{ c.title }} ({{ count(c.ID) }})</option>
            </select>
            <div class="d-none d-lg-block">
                <div v-for="c in tree" v-show="!collapsed.includes(c.ParentID)" :key="c.ID" class="d-flex align-items-center rounded-2" :class="{active:c.ID===folder,'ps-3':c.ParentID}">
                    <button v-if="children(c.ID).length && c.ID>0" class="btn btn-sm px-1 border-0" :aria-expanded="!collapsed.includes(c.ID)" :aria-label="c.Name" @click="toggle(c.ID)"><i class="bi" :class="collapsed.includes(c.ID)?'bi-chevron-right':'bi-chevron-down'"></i></button>
                    <button class="category btn btn-sm border-0 d-flex gap-2 align-items-center text-start flex-grow-1" @click="folder=c.ID">
                        <i class="bi text-primary" :class="c.ID===-1?'bi-files':'bi-folder2'"></i>{{ c.Name }}
                        <span class="ms-auto text-secondary">{{ count(c.ID) }}</span>
                    </button>
                </div>
            </div>
            <button v-if="folder!==-1 && count(folder)" class="btn btn-link btn-sm mt-2" :disabled="busy" @click="zip(rows.filter(r=>belongs(r,folder)).map(r=>r.ID))"><i class="bi bi-download"></i> Скачать категорию</button>
        </aside>
        <main>
            <div v-if="selected.length" class="d-flex flex-wrap gap-2 align-items-center rounded-top p-2 bg-primary-subtle">
                <strong class="me-auto">Выбрано {{ selected.length }}</strong>
                <button class="btn btn-sm btn-outline-primary" :disabled="busy" @click="zip(selected)">Скачать ZIP</button>
                <button class="btn btn-sm btn-outline-primary" @click="open('move')">Переместить</button>
                <button class="btn btn-sm btn-outline-danger" :disabled="busy" @click="remove(selected)">Удалить</button>
                <button class="btn btn-sm btn-outline-secondary" @click="selected=[]">Отменить</button>
            </div>
            <FileTable v-model="selected" :rows="visible" :folders="choices" :empty="!rows.length" @action="open"/>
        </main>
    </div>
    <Upload v-if="mode==='upload'||mode==='version'" :base="base" :choices="choices" :target="current" :folder="Math.max(0,folder)" :extensions="state.extensions" @close="close"/>
    <Categories v-if="mode==='categories'" :state="state" :choices="choices" :base="base" @refresh="load" @close="close"/>
    <Dialog v-if="['move','edit'].includes(mode)" :title="mode==='move'?'Переместить документы':'Реквизиты документа'" :busy="busy" @close="close">
        <div v-if="problem" class="alert alert-danger">{{ problem }}</div>
        <label v-if="mode==='edit'" class="d-block mb-2">Наименование<input v-model.trim="draft.Name" maxlength="255" class="form-control form-control-sm"></label>
        <div>Категория<FolderSelect v-model="draft.CategoryID" :choices="choices"/></div>
        <template v-if="mode==='edit'">
            <label class="d-block mt-2">Дата документа<input v-model="draft.DocumentDate" type="date" class="form-control form-control-sm"></label>
            <label class="d-block mt-2">Комментарий<textarea v-model="draft.Comment" maxlength="4000" class="form-control form-control-sm"></textarea></label>
        </template>
        <template #footer><button class="btn btn-sm btn-outline-secondary" :disabled="busy" @click="close">Отмена</button><button class="btn btn-primary btn-sm" :disabled="busy || (mode==='edit' && !draft.Name)" @click="submit">Сохранить</button></template>
    </Dialog>
    <Versions v-if="mode==='history'" :base="base" :row="current" @close="close"/>
    <Preview v-if="mode==='preview'" :rows="previewRows" :base="base" :initial="current" @close="mode=''"/>
</section>
</template>
<script setup>
import {computed,ref,watch,onMounted} from 'vue'
import api from '../../../../api'
import {ext,message,original,save} from './archive'
import Dialog from '../WorkOrderDialog.vue'
import FileTable from './FileTable.vue'
import FolderSelect from './FolderSelect.vue'
import Upload from './Upload.vue'
import Categories from './Categories.vue'
import Versions from './Versions.vue'
import Preview from './Preview.vue'
const props=defineProps({base:String})
const state=ref({rows:[],categories:[]}), loading=ref(true), busy=ref(false), error=ref(''), problem=ref('')
const rows=computed(()=>state.value.rows)
const children=id=>state.value.categories.filter(c=>c.ParentID===id)
const choices=computed(()=>[{ID:0,title:'Без категории',Name:'Без категории'},...children(0).flatMap(c=>[
    {...c,title:c.Name},...children(c.ID).map(child=>({...child,title:c.Name+' / '+child.Name}))
])])
const tree=computed(()=>[{ID:-1,title:'Все документы',Name:'Все документы'},...choices.value])
const collapsed=ref([]),folder=ref(-1),selected=ref([]),mode=ref(''),current=ref(),draft=ref({})
function toggle(id){collapsed.value=collapsed.value.includes(id)?collapsed.value.filter(x=>x!==id):[...collapsed.value,id]}
const query=ref(''),format=ref(''),author=ref(''),from=ref(''),to=ref('')
const formats=computed(()=>[...new Set(rows.value.map(r=>ext(r.Original)))].sort())
const authors=computed(()=>[...new Set(rows.value.map(r=>r.Author).filter(Boolean))].sort())
function reset(){query.value=format.value=author.value=from.value=to.value='';folder.value=-1}
const belongs=(r,id)=>id===-1||r.CategoryID===id||(id>0&&children(id).some(c=>c.ID===r.CategoryID))
const count=id=>rows.value.filter(r=>belongs(r,id)).length
const visible=computed(()=>rows.value.filter(r=>{
    const d=r.Uploaded.slice(0,10)
    return belongs(r,folder.value)&&r.Name.toLowerCase().includes(query.value.trim().toLowerCase())&&
        (!format.value||ext(r.Original)===format.value)&&(!author.value||author.value===r.Author)&&(!from.value||d>=from.value)&&(!to.value||d<=to.value)
}))
watch(visible,()=>{selected.value=[]})
async function load(){
    loading.value=true
    error.value=''
    try{
        state.value=(await api.get(props.base)).data
        if(!tree.value.some(c=>c.ID===folder.value)) folder.value=-1
    }catch(e){error.value=message(e)}
    finally{loading.value=false}
}
onMounted(load)
function close(){mode.value='';load()}
async function open(action,row=null,list){
    if(busy.value)return
    if(action==='delete')return remove([row.ID])
    if(action==='download'){
        try{save(await original(props.base,row.ID,row.Version),row.Original)}catch(e){error.value=message(e)}
        return
    }
    problem.value=''
    current.value=row
    if(action==='preview')previewRows.value=list
    draft.value=row?{CategoryID:row.CategoryID,Name:row.Name,Comment:row.Comment,DocumentDate:row.DocumentDate}:{CategoryID:0}
    mode.value=action
}
const previewRows=ref([])
async function submit(){
    busy.value=true
    try{
        if(mode.value==='edit')await api.patch(props.base+'/'+current.value.ID,draft.value)
        else await api.post(props.base+'/move',{IDs:current.value?[current.value.ID]:selected.value,CategoryID:draft.value.CategoryID})
        close()
    }catch(e){problem.value=message(e)}
    finally{busy.value=false}
}
async function remove(ids){
    if(busy.value||!confirm('Удалить документы из архива? Выбрано: '+ids.length))return
    busy.value=true
    try{await api.post(props.base+'/delete',{IDs:ids});await load()}catch(e){error.value=message(e)}finally{busy.value=false}
}
async function zip(ids){
    busy.value=true
    try{save((await api.post(props.base+'/zip',{IDs:ids},{responseType:'blob'})).data,'Документы договора.zip')}
    catch(e){error.value=message(e)}finally{busy.value=false}
}
</script>
<style scoped>
.archive,.category {font-size:13px}
.workspace {display:grid;grid-template-columns:230px minmax(0,1fr);gap:16px}
.filters {display:flex;flex-wrap:wrap;gap:8px}
.filters>input {flex:2 1 190px}
.filters select {flex:1 1 120px;min-width:0}
.filters label {display:flex;align-items:center;gap:5px}
.category {overflow-wrap:anywhere;min-width:0}
aside>div>div:hover {background:#f8f9fa}
aside>div>div.active {background:#e8f2ff}
@media(max-width:991px){.workspace{grid-template-columns:minmax(0,1fr)}}
</style>
