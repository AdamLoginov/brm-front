<template>
<Dialog :title="target?'Новая версия':'Загрузка документов'" :subtitle="target?.Name" icon="bi-file-earmark-arrow-up" wide :busy="busy" @close="$emit('close')">
    <fieldset :disabled="busy">
        <div class="row g-2 align-items-end mb-3">
            <div v-if="!target" class="col-md-4">Категория<FolderSelect v-model="category" :choices="choices"/></div>
            <label v-if="!target" class="col-md-3">Дата документа<input v-model="date" type="date" class="form-control form-control-sm"></label>
            <label class="col">Комментарий<input v-model="comment" maxlength="4000" class="form-control form-control-sm"></label>
            <div v-if="!target" class="col-auto"><button class="btn btn-sm btn-outline-secondary" @click="apply">Применить ко всем</button></div>
        </div>
        <button type="button" class="drop w-100 rounded-3 py-3 bg-light text-primary" @dragover.prevent @drop.prevent="add($event.dataTransfer.files)" @click="input.click()">
            <i class="bi bi-cloud-arrow-up fs-4"></i> Выберите файлы или перетащите сюда
            <small class="d-block text-secondary">До 64 МиБ на файл</small>
        </button>
        <input ref="input" type="file" hidden :multiple="!target" :accept="extensions.map(s=>'.'+s).join(',')" @change="add($event.target.files);$event.target.value=''">
        <div v-for="item in items" :key="item.key" class="border-bottom py-2">
            <div class="d-flex align-items-center gap-2">
                <Thumbnail :file="item.file"/>
                <div class="flex-grow-1 overflow-hidden">
                    <div class="text-truncate small">{{ item.file.name }} · {{ size(item.file.size) }}</div>
                    <div v-if="!target && !item.done" class="row g-2 mt-0">
                        <div class="col-md-5"><input v-model.trim="item.name" aria-label="Наименование" maxlength="255" class="form-control form-control-sm"></div>
                        <div class="col-md-4"><FolderSelect v-model="item.category" :choices="choices"/></div>
                        <div class="col-md-3"><input v-model="item.date" aria-label="Дата документа" type="date" class="form-control form-control-sm"></div>
                    </div>
                    <div v-if="item.progress" class="progress mt-2" style="height:5px"><div class="progress-bar" :style="{width:item.progress+'%'}"></div></div>
                    <small v-if="item.error" class="text-danger">{{item.error}}</small>
                </div>
                <span v-if="item.done" class="text-success">Загружен</span>
                <button v-else class="btn-close" aria-label="Убрать файл" @click="discard(item)"></button>
            </div>
            <div v-if="item.match" class="alert alert-warning mt-2 mb-0 py-2 small">
                {{ item.match.identical?'Идентичный файл':'Совпадает название' }} — «{{item.match.Name}}» · {{ choices.find(c=>c.ID===item.match.CategoryID)?.title }}
                <div class="d-flex flex-wrap gap-2 mt-2">
                    <button class="btn btn-sm btn-outline-primary" @click="run([item],item.match.ID)">Новая версия</button>
                    <button class="btn btn-sm btn-outline-secondary" @click="run([item],0,true)">Отдельный документ</button>
                    <button class="btn btn-sm btn-link" @click="discard(item)">Пропустить</button>
                </div>
            </div>
        </div>
    </fieldset>
    <template #footer>
        <button class="btn btn-sm btn-outline-secondary" :disabled="busy" @click="$emit('close')">{{ items.some(i=>i.done)?'Закрыть':'Отмена' }}</button>
        <button class="btn btn-sm btn-primary" :disabled="busy || !pending.length" @click="run(pending)">{{ busy?'Загрузка…':pending.some(i=>i.error)?'Повторить':'Загрузить' }} ({{pending.length}})</button>
    </template>
</Dialog>
</template>
<script setup>
import {computed,ref} from 'vue'
import api from '../../../../api'
import {size,ext,message} from './archive'
import Dialog from '../WorkOrderDialog.vue'
import FolderSelect from './FolderSelect.vue'
import Thumbnail from './Thumbnail.vue'
const props=defineProps({base:String,target:Object,folder:Number,choices:Array,extensions:Array})
const emit=defineEmits(['close'])
const items=ref([]),busy=ref(false),input=ref(),category=ref(props.folder),date=ref(''),comment=ref('')
const pending=computed(()=>items.value.filter(i=>!i.done&&!i.match))
let seq=0
function add(files){
    if(busy.value)return
    if(props.target)items.value=[]
    for(const file of files){
        items.value.push({key:++seq,file,name:file.name,category:category.value,date:date.value})
        if(props.target)break
    }
}
function apply(){for(const i of items.value)if(!i.done)Object.assign(i,{category:category.value,date:date.value,match:null})}
function discard(i){items.value=items.value.filter(x=>x.key!==i.key)}
async function send(i,id,separate){
    i.error=''
    i.progress=0
    if(!props.extensions.includes(ext(i.file.name))||!i.file.size||i.file.size>64*1024*1024){i.error='Проверьте формат и размер файла';return}
    if(!i.name){i.error='Укажите название';return}
    const data=new FormData()
    for(const [key,value] of Object.entries({file:i.file,name:i.name,category:i.category,date:i.date,comment:comment.value,separate:separate?'1':'0'}))data.append(key,value)
    try{
        await api.post(props.base+(id?'/'+id+'/versions':'/upload'),data,{onUploadProgress:e=>{i.progress=Math.min(99,Math.round(100*e.loaded/(e.total||i.file.size)))}})
        Object.assign(i,{progress:100,done:true,match:null})
    }catch(e){
        i.progress=0
        if(e.response?.status===409)i.match=e.response.data
        else i.error=message(e)
    }
}
async function run(batch,id=props.target?.ID,separate=false){
    if(busy.value)return
    busy.value=true
    const queue=[...batch]
    async function worker(){while(queue.length)await send(queue.shift(),id,separate)}
    try{await Promise.all([worker(),worker()])}finally{busy.value=false}
    if(items.value.every(i=>i.done))emit('close')
}
</script>
<style scoped>
fieldset {font-size:13px}
.drop {border:1px dashed #aec8ed}
</style>
