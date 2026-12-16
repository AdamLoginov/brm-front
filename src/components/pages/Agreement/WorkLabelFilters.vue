<template>
    <div v-if="!hideFilters" class="row g-2 align-items-end mb-2">
        <label v-for="(field,i) in fields" :key="field.key" class="col-6 col-md-3">
            {{ field.title }}
            <select v-model="values[i]" class="form-select form-select-sm mt-1" @change="reset(i+1)">
                <option value="">Все</option>
                <option v-for="[id,name] in options[i]" :key="id" :value="id">{{ name }}</option>
            </select>
        </label>
        <div class="col-6 col-md-3"><button type="button" class="btn btn-sm btn-outline-secondary w-100" @click="reset(0);$emit('clear')">Сбросить</button></div>
    </div>
    <slot :items="filtered"/>
</template>

<script setup>
// новый код chat: фильтры работают по одной и той же позиции во всех месяцах.
import {computed,ref} from 'vue';
const props=defineProps({labels:Array,query:{type:String,default:''},hideFilters:Boolean});
defineEmits(['clear']);
const fields=[
    {key:'Shop',title:'Цех'},
    {key:'Block',title:'Блок',empty:'Без блока'},
    {key:'Position',title:'Позиция',empty:'Без позиции'}
];
const values=ref(['','','']);
function reset(start){values.value.fill('',start);}
const matches=(p,n)=>fields.slice(0,n).every(({key},i)=>values.value[i]===''||p[key+'ID']===values.value[i]);
const options=computed(()=>fields.map(({key,empty},i)=>{
    const entries=new Map();
    for(const l of props.labels)for(const p of l.Places||[]){
        if(matches(p,i))entries.set(p[key+'ID'],p[key]||empty);
    }
    return [...entries].sort((a,b)=>a[1].localeCompare(b[1],'ru',{numeric:true}));
}));
const format=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:4});
const filtered=computed(()=>{
    const result=[],q=props.query.trim().toLowerCase();
    for(const l of props.labels){
        const places=(l.Places||[]).filter(p=>matches(p,3));
        if(!places.length&&values.value.some(v=>v!==''))continue;
        const positions=[...new Set(places.map(p=>p.Position||p.Block||p.Shop))].join(', ');
        if(!(l.Name+' '+positions).toLowerCase().includes(q))continue;
        const hours=places.reduce((s,p)=>s+p.Hours,0);
        const volume=places.reduce((s,p)=>s+p.Volume,0);
        result.push({...l,Positions:positions,average:volume?format.format(hours*10/volume):'—'});
    }
    return result;
});
</script>
