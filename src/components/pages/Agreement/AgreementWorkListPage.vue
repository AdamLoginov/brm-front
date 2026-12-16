<template>
    <section class="border rounded-3 bg-white p-3 catalogue">
        <div class="d-flex flex-wrap gap-2 align-items-center mb-3">
            <h1 class="h5 mb-0 me-auto">Перечень работ <span class="text-secondary">{{ catalogueRows.length }}</span></h1>
            <button class="btn btn-outline-primary btn-sm" @click="edit()">+ Добавить работу</button>
        </div>
        <p v-if="error && !draft" class="text-danger">{{ error }}</p>
        <WorkLabelFilters :key="base" v-slot="{items:filtered}" :labels="catalogueRows" :books="books" v-model:query="query">
        <div class="table-responsive">
            <table class="table table-sm table-hover align-middle">
                <thead class="table-light"><tr><th class="text-center px-2">№</th><th>Наименование</th><th class="text-end">Записей</th><th class="text-end text-nowrap" title="Сумма часов / суммарный объём">Чел-час</th><th>Ед.</th><th>Где используется</th><th></th></tr></thead>
                <tbody>
                    <tr v-for="(l,index) in filtered" :key="l.rowKey">
                        <td class="text-center text-secondary px-2">{{ index+1 }}</td>
                        <td><button type="button" class="btn btn-link p-0 text-start work-history" aria-haspopup="dialog" @click="history=l">{{ l.Name }}</button></td>
                        <td class="text-end" title="Сколько раз работа встречается в выбранных книгах наряд-заданий">{{ l.entries }}</td>
                        <td class="text-end">{{ l.average }}</td>
                        <td>{{ units.find(u=>u.ID===l.UnitID)?.name||'—' }}</td>
                        <td>{{ l.Positions||'—' }}</td>
                        <td><button class="btn btn-sm btn-outline-primary" @click="edit(l)">Изменить</button></td>
                    </tr>
                </tbody>
            </table>
        </div>
        <p v-if="!filtered.length" class="text-secondary">{{ loading?'Загрузка…':'Нет работ для отображения' }}</p>
        </WorkLabelFilters>
        <WorkOrderDialog v-if="history" wide :title="history.Name" :subtitle="history.Positions || 'Использование по месяцам'" icon="bi-calendar3" @close="history=null">
            <div v-if="history.entries" class="table-responsive border rounded-3">
                <table class="table table-sm align-middle text-end text-nowrap mb-0 monthly-work">
                    <thead class="table-light"><tr>
                        <th class="text-start">Месяц</th><th>Записей</th>
                        <th>Объём{{ historyUnit ? ', '+historyUnit : '' }}</th>
                        <th>Всего чел.-ч</th><th>Чел.-ч/ед.</th>
                    </tr></thead>
                    <tbody><template v-for="row in monthRows" :key="row.key||'total'">
                    <tr :class="row.key?'month-toggle':'month-total'" @click="row.key && toggleMonth(row)">
                        <th scope="row" class="text-start">
                            <button v-if="row.key" type="button" class="btn btn-link p-0 text-decoration-none text-capitalize" :aria-expanded="!!details[row.key]">
                                <i class="bi bi-chevron-right me-2 month-arrow" aria-hidden="true"></i>{{ monthName(row.key) }}
                            </button>
                            <template v-else>Итого</template>
                        </th>
                        <td>{{ row.entries }}</td>
                        <td>{{ row.volume ? number.format(row.volume/1000) : '—' }}</td>
                        <td>{{ row.known ? number.format(row.hours/100) : '—' }}</td>
                        <td>{{ row.average }}</td>
                    </tr>
                    <Transition name="month-slide">
                    <tr v-if="details[row.key]"><td colspan="5" class="text-start text-wrap bg-light p-0 border-0">
                        <div v-month-height class="month-panel"><div class="px-2 py-2 border-bottom">
                        <div class="border rounded-3 bg-white overflow-hidden">
                            <div class="px-3 py-2 fw-semibold border-bottom"><i class="bi bi-journal-text text-primary me-2"></i>Записи книги
                                <span class="badge rounded-pill bg-primary-subtle text-primary ms-1">{{ row.entries }}</span>
                            </div>
                            <div v-if="details[row.key].loading" class="p-3 text-secondary" role="status">Загрузка записей…</div>
                            <div v-else-if="details[row.key].error" class="p-3 text-danger" role="alert">{{ details[row.key].error }}</div>
                            <table v-else class="table table-sm table-hover align-middle mb-0 records">
                                <thead><tr><th>Дата и смена</th><th>Наименование работы</th><th class="text-end">Объём</th><th class="text-end">Чел.-ч</th><th>Материалы</th></tr></thead>
                                <tbody>
                                    <tr v-for="{task,date,shift,link} in details[row.key].rows" :key="task.ID">
                                        <td class="text-nowrap">{{ date.split('-').reverse().join('.') }}<br><small class="text-secondary">Смена {{ shift }}</small></td>
                                        <td><RouterLink :to="link">{{ task.name }}</RouterLink>
                                            <span v-if="task.accounted" class="badge text-bg-light ms-1">Не учтён</span>
                                        </td>
                                        <td class="text-end text-nowrap">
                                            <template v-if="workQuantity(task)">{{ quantityDisplay(workQuantity(task)) }} {{ unitName(task.unit_id) }}</template>
                                            <span v-else class="text-danger">—</span>
                                        </td>
                                        <td class="text-end text-nowrap">
                                            <span v-if="task.hours_not_specified||task.hours_hundredths==null" class="text-danger">—</span>
                                            <template v-else>{{ quantityDisplay(task.hours_hundredths,2) }}</template>
                                        </td>
                                        <td>
                                            <div v-for="usage in task.materials" :key="usage.ID">{{ materialLabel(usage) }}</div>
                                            <span v-if="!task.materials?.length">—</span>
                                        </td>
                                    </tr>
                                </tbody>
                                <tfoot class="table-light fw-semibold"><tr>
                                    <td colspan="2">Итого за месяц</td>
                                    <td class="text-end text-nowrap">{{ row.volume ? quantityDisplay(row.volume)+' '+(historyUnit||'') : '—' }}</td>
                                    <td class="text-end">{{ row.known ? quantityDisplay(row.hours,2) : '—' }}</td><td></td>
                                </tr></tfoot>
                            </table>
                        </div>
                        </div></div>
                    </td></tr>
                    </Transition>
                    </template></tbody>
                </table>
            </div>
            <p v-else class="mb-0 text-secondary">По этой работе пока нет записей в книге.</p>
            <p v-if="history.excluded" class="text-secondary small mt-2 mb-0">
                Из {{ history.entries }} записей исключено из расчёта объёма и часов по отметке «Не учтён» — {{ history.excluded }}.
            </p>
            <p v-if="history.known < history.entries-history.excluded" class="text-secondary small mt-2 mb-0">
                Не заполнены часы у {{ history.entries-history.excluded-history.known }} из {{ history.entries-history.excluded }} учитываемых записей.
            </p>
        </WorkOrderDialog>
        <WorkOrderDialog v-if="draft" compact :title="draft.ID?'Изменить работу':'Добавить работу'" :busy="busy" @close="draft=null">
            <label class="form-label w-100">Наименование<input v-model.trim="draft.Name" class="form-control form-control-sm"></label>
            <label class="form-label w-100">Единица измерения
                <select v-model="draft.UnitID" class="form-select form-select-sm">
                    <option :value="0">—</option>
                    <option v-for="u in units" :key="u.ID" :value="u.ID">{{ u.name }}</option>
                </select>
            </label>
            <label v-if="draft.ID" class="form-check">
                <input v-model="draft.Propagate" class="form-check-input" type="checkbox">
                Обновить название и в ранее созданных группах
            </label>
            <p v-if="error" class="text-danger">{{ error }}</p>
            <template #footer><button class="btn btn-primary btn-sm" :disabled="busy||!draft.Name" @click="save">Сохранить</button></template>
        </WorkOrderDialog>
    </section>
</template>

<script setup>
// новый код chat: перечень общий для всех месяцев договора.
import {computed,ref,watch} from 'vue';
import {useRoute} from 'vue-router';
import api from '../../../api';
import WorkOrderDialog from './WorkOrderDialog.vue';
import WorkLabelFilters from './WorkLabelFilters.vue';
import {workError,workQuantity,quantityDisplay} from './workOrderHelpers';
const route=useRoute();
const books=ref([]);
const history=ref(null);
// новый код chat: загружаем исходные записи только для раскрытых месяцев.
const details=ref({});
// Измеряем содержимое заново, когда вместо сообщения о загрузке появляется таблица.
const vMonthHeight={
    mounted(el){
        const content=el.firstElementChild;
        const measure=()=>el.style.setProperty('--month-height',content.offsetHeight+'px');
        measure();
        el.monthObserver=new ResizeObserver(measure);
        el.monthObserver.observe(content);
    },
    beforeUnmount(el){el.monthObserver.disconnect();}
};
const stock=ref(null);
watch(history,()=>{details.value={};},{flush:'sync'});
const unitName=id=>units.value.find(u=>u.ID===id)?.name||'';
function materialLabel(usage){
    const item=stock.value?.get(usage.material_id);
    const name=item ? item.name+' · '+(item.is_contractor?'подрядчика':'заказчика') : 'Материал № '+usage.material_id;
    return name+' — '+quantityDisplay(usage.quantity_thousandths)+' '+unitName(item?.unit_id);
}
async function toggleMonth({key,places,entries}){
    if(details.value[key]){
        delete details.value[key];
        return;
    }
    const current=history.value, path=base.value;
    const book=books.value.find(b=>b.id===key)?.bookId;
    const state=ref({loading:true}).value;
    details.value[key]=state;
    try{
        if(!book)throw new Error();
        const {data}=await api.get(path+'/work-orders/books/'+book);
        if(details.value[key]!==state)return;
        const days=new Map(data.days.map(day=>[day.ID,day.date]));
        // Для позиции блок уже определён справочником, для остальных строк сверяем его явно.
        const rows=[];
        for(const shift of data.shifts||[]){
            const date=days.get(shift.day_id);
            for(const task of shift.tasks||[]){
                if(task.label_id!==current.ID||!places.some(p=>p.ShopID===shift.workshop_id &&
                    p.PositionID===(task.position_id||0) && (p.PositionID||p.BlockID===(task.block_id||0))))continue;
                const link={name:'agreement-work-orders',params:{id:route.params.id},query:{book,date,task:task.ID}};
                rows.push({task,date,shift:shift.number,link});
            }
        }
        if(rows.length!==entries){
            state.error='Количество записей в книге изменилось. Обновите перечень работ.';
            return;
        }
        state.rows=rows.sort((a,b)=>a.date.localeCompare(b.date)||a.shift-b.shift||a.task.ID-b.task.ID);
        if(!stock.value && rows.some(r=>r.task.materials?.length)){
            const response=await api.get(path+'/warehouse').catch(()=>null);
            if(response && path===base.value)stock.value=new Map(response.data.map(m=>[m.ID,m]));
        }
    }catch{
        state.error='Не удалось загрузить записи книги. Сверните и снова раскройте месяц.';
    }finally{state.loading=false;}
}
const historyUnit=computed(()=>units.value.find(u=>u.ID===history.value?.UnitID)?.name);
const monthRows=computed(()=>history.value ? [...history.value.months(),history.value] : []);
const number=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:3});
const monthFormat=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric'});
const monthName=key=>monthFormat.format(new Date(Math.floor(key/100),key%100-1,1));
const items=ref([]),units=ref([]),query=ref(''),draft=ref(null),error=ref(''),busy=ref(false),loading=ref(false);
// Объединяем месяцы только внутри одной позиции, блока или цеха.
const catalogueRows=computed(()=>items.value.flatMap(label=>{
    if(!label.Places?.length)return [{...label,rowKey:String(label.ID)}];
    const groups=new Map();
    for(const place of label.Places){
        const key=[label.ID,place.ShopID,place.BlockID,place.PositionID].join(':');
        if(!groups.has(key))groups.set(key,{...label,rowKey:key,Places:[]});
        groups.get(key).Places.push(place);
    }
    return [...groups.values()];
}));
const base=computed(()=>'/agreements/'+route.params.id);
async function load(){
    const path=base.value;
    history.value=null;
    stock.value=null;
    loading.value=true;
    draft.value=null;
    items.value=[];
    error.value='';
    try{
        const [labels,refs,list]=await Promise.all([
            api.get(path+'/work-orders/labels'),api.get(path+'/work-references'),api.get(path+'/work-orders').catch(()=>null)
        ]);
        if(path!==base.value)return;
        // Берём и пустые книги, которых ещё нет среди мест использования работ.
        books.value=(list?.data||[]).map(b=>{
            const id=b.year*100+Number(b.month);
            return {id,name:monthName(id),bookId:b.ID};
        }).sort((a,b)=>b.id-a.id);
        if(!list)error.value='Не удалось загрузить список книг наряд-заданий.';
        items.value=labels.data;
        units.value=refs.data.units;
    }catch(e){error.value=workError(e);}
    finally{loading.value=false;}
}
function edit(l){
    error.value='';
    draft.value={ID:l?.ID||0,Name:l?.Name||'',UnitID:l?.UnitID||0,Propagate:false};
}
async function save(){
    busy.value=true;
    try{
        await api.post(base.value+'/work-orders/labels',draft.value);
        await load();
    }catch(e){error.value=workError(e);}
    finally{busy.value=false;}
}
watch(base,load,{immediate:true});
</script>

<style scoped>
.catalogue{font-size:13px}
.work-history{font:inherit;vertical-align:baseline}
.monthly-work{font-variant-numeric:tabular-nums}
.monthly-work :is(td,th){padding:10px 12px}
.month-toggle{cursor:pointer}
.month-arrow{display:inline-block}
[aria-expanded="true"] .month-arrow{transform:rotate(90deg)}
.month-panel{height:var(--month-height,0px);overflow:hidden}
.month-slide-enter-from,.month-slide-leave-to{opacity:0}
.month-slide-enter-from .month-panel,.month-slide-leave-to .month-panel{height:0}
@media (prefers-reduced-motion:no-preference){
    .month-arrow{transition:transform .2s ease}
    .month-panel{transition:height .24s cubic-bezier(.25,.8,.25,1)}
    .month-slide-enter-active,.month-slide-leave-active{transition:opacity .24s ease}
}
.month-toggle button{font:inherit;font-weight:500}
.month-toggle:hover>*{background:#f4f8ff}
.month-total>*{background:#edf5ff;font-weight:600;border-bottom:0}
.records{min-width:690px;font-size:13px}
.records :is(td,th){padding:8px 10px;overflow-wrap:anywhere}
.records th{white-space:nowrap}
.records thead th:last-child{min-width:255px}
.records td:nth-child(2){width:40%}
</style>
