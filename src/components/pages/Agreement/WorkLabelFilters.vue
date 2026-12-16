<template>
    <div v-if="!hideFilters" class="filter-container mb-2">
      <div class="filter-line d-flex align-items-end gap-2">
        <label class="filter-search">Поиск
            <input :value="query" type="search" class="form-control form-control-sm mt-1" placeholder="Поиск по названию или позиции" @input="$emit('update:query',$event.target.value)">
        </label>
        <div v-if="books" class="filter-choice Books">
            Книги наряд-заданий
            <MultiSelect v-model="months" class="mt-1" :options="books" multiple plain-selection portal open-down
                value-key="id" label-key="name" placeholder="Все книги" search-placeholder="Месяц или год"
                @update:model-value="reset(0)" />
        </div>
        <label v-for="(field,i) in fields.slice(0,2)" :key="field.key" class="filter-choice" :class="field.key">
            {{ field.title }}
            <select v-model="values[i]" class="form-select form-select-sm mt-1" @change="reset(i+1)">
                <option value="">Все</option>
                <option v-for="[id,name] in options[i]" :key="id" :value="id">{{ name }}</option>
            </select>
        </label>
        <div class="filter-choice Position">
            Позиция
            <MultiSelect v-model="positionSelection" class="mt-1" :options="positionOptions"
                :multiple="false" plain-selection portal open-down value-key="id" label-key="name"
                placeholder="Все" search-placeholder="Поиск по номеру или названию позиции" />
        </div>
        <button type="button" class="btn btn-sm btn-outline-secondary flex-shrink-0 px-3" @click="months=[];reset(0);$emit('update:query','')">Сбросить</button>
      </div>
    </div>
    <slot :items="filtered"/>
</template>

<script setup>
// новый код chat: фильтры работают по одной и той же позиции во всех месяцах.
import {computed,ref} from 'vue';
import MultiSelect from '../../MultiSelect.vue';
const props=defineProps({labels:Array,books:Array,query:{type:String,default:''},hideFilters:Boolean});
defineEmits(['update:query']);
const fields=[
    {key:'Shop',title:'Цех'},
    {key:'Block',title:'Блок',empty:'Без блока'},
    {key:'Position',title:'Позиция',empty:'Без позиции'}
];
const values=ref(['','','']);
function reset(start){values.value.fill('',start);}
// В пределах договора книга уникальна по году и месяцу.
const months=ref([]);
const matches=(p,n)=>(!months.value.length||months.value.includes(p.Year*100+p.Month))
    && fields.slice(0,n).every(({key},i)=>values.value[i]===''||p[key+'ID']===values.value[i]);
const options=computed(()=>fields.map(({key,empty},i)=>{
    const entries=new Map();
    for(const l of props.labels)for(const p of l.Places||[]){
        if(matches(p,i))entries.set(p[key+'ID'],p[key]||empty);
    }
    return [...entries].sort((a,b)=>a[1].localeCompare(b[1],'ru',{numeric:true}));
}));
const positionOptions=computed(()=>[{id:'',name:'Все'},...options.value[2].map(([id,name])=>({id,name}))]);
const positionSelection=computed({
    get:()=>[values.value[2]],
    set:ids=>{values.value[2]=ids[0]??'';}
});
const format=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1});
// Сначала складываем сотые часа и тысячные объёма, затем округляем отношение.
function totals(places){
    const sum={entries:0,excluded:0,hours:0,volume:0,known:0};
    for(const p of places){
        sum.entries+=p.Entries;
        sum.excluded+=p.Excluded||0;
        sum.hours+=p.Hours;
        sum.volume+=p.Volume;
        sum.known+=p.KnownHours;
    }
    sum.average=sum.volume && sum.known ? format.format(sum.hours*10/sum.volume) : '—';
    return sum;
}
function monthly(places){
    const months=new Map();
    for(const p of places){
        const key=p.Year*100+p.Month;
        if(!months.has(key))months.set(key,[]);
        months.get(key).push(p);
    }
    return [...months].sort(([a],[b])=>b-a).map(([key,rows])=>({key,places:rows,...totals(rows)}));
}
const filtered=computed(()=>{
    const result=[],q=props.query.trim().toLowerCase();
    for(const l of props.labels){
        const places=(l.Places||[]).filter(p=>matches(p,3));
        if(!places.length&&(months.value.length||values.value.some(v=>v!=='')))continue;
        const positions=[...new Set(places.map(p=>p.Position||p.Block||p.Shop))].join(', ');
        if(!(l.Name+' '+positions).toLowerCase().includes(q))continue;
        result.push({...l,Positions:positions,...totals(places),months:()=>monthly(places)});
    }
    return result;
});
</script>

<style scoped>
.filter-container{container-type:inline-size}
.filter-search{flex:1 0 15rem}
.filter-choice{flex:0 1 max-content;min-width:6rem}
.filter-choice select{width:auto;min-width:100%;max-width:100%;text-overflow:ellipsis}
.filter-choice.Shop{max-width:16%}
.filter-choice.Block{max-width:20%}
.filter-choice.Position{flex-basis:40%;max-width:40%;min-width:9rem}
.filter-choice.Books{flex:0 0 13rem}
@container (max-width:1040px){
    .filter-line{flex-wrap:wrap}
    .filter-search{flex-basis:100%}
    .filter-line .filter-choice{flex:1 1 6rem;max-width:100%;min-width:0}
    .filter-line .Position{flex-grow:3}
}
@container (max-width:480px){
    .filter-line .Shop,.filter-line .Block{flex-basis:calc(50% - .25rem)}
}
</style>
