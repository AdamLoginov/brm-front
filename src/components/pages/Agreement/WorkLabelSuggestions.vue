<template>
    <div v-if="suggestions.length" class="suggestions border rounded-2 mt-2 overflow-hidden">
        <div class="px-2 py-1 bg-light text-secondary small">Подходящие наименования · {{ suggestions[0].reason }}</div>
        <button v-for="item in suggestions" :key="item.label.rowKey" type="button"
            class="option border-0 border-top w-100 text-start p-2" @click="$emit('pick',item.label.rowKey)">
            <span class="place text-primary">{{ item.place }}</span>
            <span>{{ item.label.Name }}</span>
            <span class="text-nowrap text-secondary">{{ item.label.average }} чел.-ч/{{ item.label.UnitID ? unitName(item.label.UnitID) : 'ед.' }}</span>
        </button>
    </div>
</template>

<script setup>
import {computed} from 'vue';
const props=defineProps({items:Array,rows:Array,period:Number,location:[String,Number],unitName:Function});
defineEmits(['pick']);

// Сопоставляем полные названия без учёта регистра, пунктуации и лишних пробелов.
const normalize=text=>(text||'').toLowerCase().replaceAll('ё','е').replace(/[^а-яa-z0-9]+/g,' ').trim();
const skip=new Set(['для','при','под','над','без','поз','блок','цех','или','после']);
const words=text=>new Set(text.split(' ').filter(w=>w.length>2 && /[а-яa-z]/.test(w) && !skip.has(w)));
function similarity(a,b){
    let hits=0;
    for(const word of a)if(b.has(word))hits++;
    return hits ? 2*hits/(a.size+b.size) : 0;
}
const reasons=['по записям прошлых месяцев','по названию из перечня','по записям других позиций','по перечню других позиций','по общим словам'];
const suggestions=computed(()=>{
    const names=[...new Set(props.rows.map(r=>normalize(r.task.name)).filter(Boolean))];
    if(!names.length)return [];
    const tokens=names.map(words);
    const matches=[];
    let best=4;
    for(const label of props.items){
        const p=label.Places?.[0];
        const location=p?.PositionID || (p?.BlockID?'block:'+p.BlockID:'shop:'+p?.ShopID);
        const local=location===props.location;
        if(!local && best<2)continue;
        const previous=new Set();
        for(const month of label.Places||[]){
            if(month.Year*100+month.Month>=props.period)continue;
            for(const name of month.SourceNames||[])previous.add(normalize(name));
        }
        const title=normalize(label.Name);
        const history=names.filter(name=>previous.has(name)).length;
        const catalogue=names.filter(name=>title && (name===title ||
            (' '+name+' ').includes(' '+title+' ') || (' '+title+' ').includes(' '+name+' '))).length;
        // Сначала проверяем историю и перечень на текущем месте, затем на остальных.
        const rank=history||catalogue ? (local?0:2)+(history?0:1) : 4;
        if(rank>best)continue;
        let score=history||catalogue;
        if(rank===4){
            for(const text of [title,...previous]){
                const candidate=words(text);
                for(const set of tokens)score=Math.max(score,similarity(set,candidate));
            }
            if(!score)continue;
        }
        if(rank<best){best=rank;matches.length=0;}
        const place=p?.Position?.split(' · ')[0]||p?.Block||p?.Shop||'Без привязки';
        matches.push({label,place,score,local,reason:reasons[rank]});
    }
    return matches.sort((a,b)=>b.score-a.score||b.local-a.local||b.label.entries-a.label.entries).slice(0,5);
});
</script>

<style scoped>
.suggestions{font-size:13px;font-weight:400}
.option{display:grid;grid-template-columns:minmax(5rem,auto) 1fr auto;align-items:center;gap:8px;background:white;color:inherit;overflow-wrap:anywhere}
.option:hover,.option:focus-visible{background:#edf5ff;outline-offset:-2px}
.place{font-weight:500;max-width:10rem}
@media(max-width:575px){
    .option{grid-template-columns:1fr auto}
    .option span:nth-child(2){grid-row:2;grid-column:1/-1}
}
</style>
