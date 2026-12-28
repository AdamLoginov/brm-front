<template>
    <div class="d-flex align-items-center justify-content-between mb-1">
        <span class="fw-medium">{{ title }}</span>
        <button type="button" class="btn btn-link btn-sm p-0" :disabled="disabled || saving" @click="show">
            <i class="bi bi-list-ul me-1"></i>Список
        </button>
    </div>
    <MultiSelect v-model="selection" :options="entries" label-key="name" :multiple="false" searchable plain-selection portal
        :disabled="disabled || loading" :placeholder="'Выберите '+noun" :search-placeholder="category?'Поиск или новая категория':'Поиск или новый размер'">
        <template #search-action="{query,select}">
            <button type="button" v-if="clean(query) && !exists(query)" class="btn btn-sm btn-link text-start text-break w-100"
                :disabled="saving || clean(query).length>100" @click.stop="save(query,select)">
                <i class="bi bi-plus-circle me-1"></i>Добавить «{{ clean(query) }}»
            </button>
            <button v-if="modelValue" type="button" class="btn btn-link btn-sm text-secondary" @click.stop="select(null)">{{ category?'Без категории':'Без размера' }}</button>
        </template>
    </MultiSelect>
    <small v-if="loading">Загружаем {{ plural }}…</small>
    <div v-if="error && !opened" class="text-danger small" role="alert">{{ error }} <button type="button" class="btn btn-link btn-sm" @click="load">Обновить</button></div>
    <dialog ref="panel" class="border-0 shadow p-0" :aria-labelledby="uid+'-heading'" @cancel="saving && $event.preventDefault()" @close="opened=false" @click.self="!saving && panel.close()">
        <div class="d-flex flex-column h-100">
            <header class="p-3 border-bottom d-flex align-items-center justify-content-between">
                <h3 :id="uid+'-heading'" class="fs-6 mb-0">{{ category?'Категории СИЗ':'Размеры СИЗ' }}</h3>
                <button type="button" class="btn-close" aria-label="Закрыть список" :disabled="saving" @click="panel.close()"></button>
            </header>
            <fieldset :disabled="saving || loading" class="p-3">
                <label :for="uid" class="form-label">{{ editing ? 'Изменить '+noun : createLabel }}</label>
                <div class="input-group input-group-sm">
                    <input :id="uid" ref="field" v-model="draft" maxlength="100" class="form-control" :placeholder="category?'Например, спецодежда':'48–50, XL, 42'" @keydown.enter.prevent="save(draft)">
                    <button type="button" class="btn btn-primary" :disabled="!clean(draft)" @click="save(draft)">{{ editing ? 'Сохранить' : 'Добавить' }}</button>
                    <button type="button" v-if="editing" class="btn btn-outline-secondary" @click="edit()">Отмена</button>
                </div>
                <small v-if="editing" class="text-secondary">{{ title }} изменится у всех связанных СИЗ, включая выданные сотрудникам.</small>
            </fieldset>
            <div v-if="error" class="alert alert-danger mx-3" role="alert">{{ error }}</div>
            <div class="overflow-auto px-3 pb-3">
                <div v-if="loading">Загрузка…</div>
                <div v-else-if="!entries.length && !error" class="text-secondary">{{ category?'Категорий':'Размеров' }} пока нет</div>
                <div v-for="row in entries" :key="row.ID" class="border-bottom d-flex align-items-center py-2">
                    <span class="text-break me-auto">{{ row.name }}</span>
                    <button type="button" class="btn btn-sm btn-link" :aria-label="'Изменить '+row.name" :disabled="saving" @click="edit(row)"><i class="bi bi-pencil"></i></button>
                    <button type="button" class="btn btn-sm btn-link text-danger" :aria-label="'Удалить '+row.name" :disabled="saving" @click="remove(row)"><i class="bi bi-trash"></i></button>
                </div>
            </div>
        </div>
    </dialog>
</template>
<script setup>
import {computed,ref,onMounted,useId} from 'vue'
import MultiSelect from '../../MultiSelect.vue'
import api from '../../../api'
const props=defineProps({modelValue:Number,disabled:Boolean,category:Boolean})
const endpoint=props.category?'/ppe-categories':'/ppe-sizes'
const title=props.category?'Категория':'Размер'
const noun=props.category?'категорию':'размер'
const plural=props.category?'категории':'размеры'
const createLabel=props.category?'Новая категория':'Новый размер'
const uid=useId()
const emit=defineEmits(['update:modelValue','pending','changed'])
const entries=ref([]),loading=ref(false),saving=ref(false),error=ref('')
const panel=ref(),field=ref(),opened=ref(false),editing=ref(null),draft=ref('')
const selection=computed({get:()=>props.modelValue?[props.modelValue]:[],set:ids=>emit('update:modelValue',ids[0]||null)})
const clean=s=>s.trim().replace(/\s+/g,' ')
const exists=s=>entries.value.some(r=>r.name.toLowerCase()===clean(s).toLowerCase())
const sort=()=>entries.value.sort((a,b)=>a.name.localeCompare(b.name,'ru',{numeric:true}))
async function load(){
    loading.value=true
    error.value=''
    try{entries.value=(await api.get(endpoint)).data;sort()}
    catch{error.value='Не удалось загрузить '+plural+'.'}
    finally{loading.value=false}
}
onMounted(load)
function edit(row){
    editing.value=row?.ID
    draft.value=row?.name||''
    error.value=''
    field.value.focus()
}
function show(){
    opened.value=true
    panel.value.showModal()
    edit()
    load()
}
async function change(action){
    if(saving.value)return
    saving.value=true
    emit('pending',true)
    error.value=''
    try{await action()}
    catch(e){error.value=typeof e.response?.data==='string'?e.response.data:'Не удалось изменить список.'}
    finally{saving.value=false;emit('pending',false)}
}
function save(value,select){
    const name=clean(value)
    if(!name)return
    const id=select?null:editing.value
    change(async()=>{
        const {data}=await (id?api.put(endpoint+'/'+id,{name}):api.post(endpoint,{name}))
        entries.value=[...entries.value.filter(r=>r.ID!==data.ID),data]
        sort()
        if(select)select(data.ID)
        else edit()
        if(id)emit('changed')
    })
}
function remove(row){
    if(!window.confirm('Удалить '+noun+' «'+row.name+'»? '+title+' очистится у всех связанных СИЗ. Вещи останутся у сотрудников.'))return
    change(async()=>{
        await api.delete(endpoint+'/'+row.ID)
        entries.value=entries.value.filter(r=>r.ID!==row.ID)
        if(props.modelValue===row.ID)selection.value=[]
        if(editing.value===row.ID)edit()
        emit('changed')
    })
}
</script>
<style scoped>
dialog{position:fixed;inset:0 0 0 auto;margin:0;width:min(400px,100vw);height:100dvh;max-height:100dvh;max-width:100vw;font-size:13px}
dialog::backdrop{background:#15253840}
button,input{font-size:13px}
@media(prefers-reduced-motion:no-preference){dialog[open]{animation:slide-in .2s ease-out}}
@keyframes slide-in{from{transform:translateX(100%)}}
</style>
