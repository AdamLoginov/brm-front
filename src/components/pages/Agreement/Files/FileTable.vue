<template>
<div class="table-responsive border rounded-3">
    <table class="table align-middle table-hover mb-0">
        <thead class="table-light"><tr>
            <th><input type="checkbox" class="form-check-input" aria-label="Выбрать все" :disabled="!rows.length" :checked="!!rows.length && selected.length===rows.length" :indeterminate="selected.length>0&&selected.length<rows.length" @change="selected=$event.target.checked?rows.map(r=>r.ID):[]"></th>
            <th>№</th>
            <th v-for="[key,title] in columns" :key="key">
                <button v-if="key!=='CategoryID' && key!=='Author'" class="btn p-0 border-0 fw-semibold" @click="sort(key)">{{ title }} <i v-if="field===key" :class="direction===1?'bi bi-arrow-up':'bi bi-arrow-down'"></i></button>
                <span v-else>{{ title }}</span>
            </th>
            <th aria-label="Действия"></th>
        </tr></thead>
        <tbody>
            <tr v-for="(r,i) in sorted" :key="r.ID" :class="{'table-primary':selected.includes(r.ID)}">
                <td><input v-model="selected" type="checkbox" class="form-check-input" :value="r.ID" :aria-label="r.Name"></td>
                <td>{{ i+1 }}</td>
                <td class="name">
                    <i :class="['bi',icon(r.Original),'me-1']"></i>
                    <button class="btn btn-link text-start p-0 border-0" @click="emit('action','preview',r,sorted)">{{ r.Name }}</button>
                    <span v-if="r.Version>1" class="badge text-bg-light ms-1">v{{r.Version}}</span>
                    <small v-if="r.Comment" class="d-block text-secondary">{{ r.Comment }}</small>
                </td>
                <td class="folder">{{ folders.find(c=>c.ID===r.CategoryID)?.title }}</td>
                <td>{{ date(r.DocumentDate) }}</td><td>{{ date(r.Uploaded) }}</td><td>{{ r.Author || '—' }}</td><td>{{ size(r.Size) }}</td>
                <td><button class="btn btn-sm text-secondary border-0" aria-label="Действия" @click.stop="show($event,r)"><i class="bi bi-three-dots-vertical"></i></button></td>
            </tr>
            <tr v-if="!rows.length"><td colspan="9" class="text-center text-secondary py-4">{{ empty?'Документов пока нет':'Документы не найдены' }}</td></tr>
        </tbody>
    </table>
    <Teleport to="body">
        <div v-if="menu" class="dropdown-menu show position-fixed shadow-sm" :style="menu.style">
            <button v-for="[key,title,iconName] in actions" :key="key" class="dropdown-item" :class="{'text-danger':key==='delete'}" @click="emit('action',key,menu.row,sorted);hide()"><i :class="['bi','me-2',iconName]"></i>{{ title }}</button>
        </div>
    </Teleport>
</div>
</template>
<script setup>
import {computed,ref,onBeforeUnmount,onMounted} from 'vue'
import {icon,size,date} from './archive'
const props=defineProps({rows:Array,folders:Array,empty:Boolean})
const selected=defineModel()
const emit=defineEmits(['action'])
const columns=[['Name','Наименование'],['CategoryID','Категория'],['DocumentDate','Дата документа'],['Uploaded','Загружен'],['Author','Автор'],['Size','Размер']]
const actions=[['preview','Открыть','bi-eye'],['download','Скачать','bi-download'],['edit','Изменить реквизиты','bi-pencil'],['move','Переместить','bi-folder-symlink'],['version','Загрузить новую версию','bi-upload'],['history','История версий','bi-clock-history'],['delete','Удалить','bi-trash']]
const field=ref('Uploaded'),direction=ref(-1),menu=ref(null)
function sort(key){direction.value=field.value===key?-direction.value:1;field.value=key}
const sorted=computed(()=>[...props.rows].sort((a,b)=>{
    const x=a[field.value],y=b[field.value]
    return direction.value*(field.value==='Size'?x-y:field.value==='Uploaded'?Date.parse(x)-Date.parse(y):x.localeCompare(y,'ru',{numeric:true}))
}))
function show(e,row){
    if(menu.value?.row.ID===row.ID)return hide()
    const box=e.currentTarget.getBoundingClientRect()
    menu.value={row,style:{right:Math.max(4,innerWidth-box.right)+'px',top:Math.max(4,Math.min(innerHeight-248,box.bottom))+'px'}}
}
function hide(){menu.value=null}
function key(e){if(e.key==='Escape')hide()}
const events=[['click',hide],['keydown',key],['scroll',hide,true],['resize',hide]]
onMounted(()=>events.forEach(args=>window.addEventListener(...args)))
onBeforeUnmount(()=>events.forEach(args=>window.removeEventListener(...args)))
</script>
<style scoped>
button,.dropdown-menu {font-size:13px}
.dropdown-menu {max-height:calc(100vh - 8px);overflow:auto}
th,td {padding:.6rem;white-space:nowrap}
.name,.folder {white-space:normal;overflow-wrap:anywhere;min-width:110px}
.name {width:100%;min-width:200px}
.name button {overflow-wrap:anywhere}
th:last-child,td:last-child:not([colspan]) {position:sticky;right:0;z-index:1}
</style>
