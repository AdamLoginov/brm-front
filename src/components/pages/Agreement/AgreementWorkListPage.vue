<template>
    <section class="border rounded-3 bg-white p-3 catalogue">
        <div class="d-flex flex-wrap gap-2 align-items-center mb-3">
            <h1 class="h5 mb-0 me-auto">Перечень работ <span class="text-secondary">{{ items.length }}</span></h1>
            <button class="btn btn-outline-primary btn-sm" @click="edit()">+ Добавить работу</button>
        </div>
        <p v-if="error && !draft" class="text-danger">{{ error }}</p>
        <WorkLabelFilters :key="base" v-slot="{items:filtered}" :labels="items" :books="books" v-model:query="query">
        <div class="table-responsive">
            <table class="table table-sm table-hover align-middle">
                <thead class="table-light"><tr><th class="text-center px-2">№</th><th>Наименование</th><th class="text-end">Записей</th><th class="text-end text-nowrap" title="Сумма часов / суммарный объём">Чел-час</th><th>Ед.</th><th>Где используется</th><th></th></tr></thead>
                <tbody>
                    <tr v-for="(l,index) in filtered" :key="l.ID">
                        <td class="text-center text-secondary px-2">{{ index+1 }}</td>
                        <td><button type="button" class="btn btn-link p-0 text-start work-history" aria-haspopup="dialog" @click="history=l">{{ l.Name }}</button></td>
                        <td class="text-end">{{ l.entries }}</td>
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
        <WorkOrderDialog v-if="history" :title="history.Name" subtitle="Использование по месяцам" icon="bi-calendar3" @close="history=null">
            <div v-if="history.entries" class="table-responsive border rounded-3">
                <table class="table table-sm align-middle text-end text-nowrap mb-0 monthly-work">
                    <thead class="table-light"><tr>
                        <th class="text-start">Месяц</th><th>Записей</th>
                        <th>Объём{{ historyUnit ? ', '+historyUnit : '' }}</th>
                        <th>Всего чел.-ч</th><th>Чел.-ч/ед.</th>
                    </tr></thead>
                    <tbody><tr v-for="row in monthRows" :key="row.key">
                        <th scope="row" class="text-start">{{ row.key ? monthName(row.key) : 'Итого' }}</th>
                        <td>{{ row.entries }}</td>
                        <td>{{ row.volume ? number.format(row.volume/1000) : '—' }}</td>
                        <td>{{ row.known ? number.format(row.hours/100) : '—' }}</td>
                        <td>{{ row.average }}</td>
                    </tr></tbody>
                </table>
            </div>
            <p v-else class="mb-0 text-secondary">По этой работе пока нет записей в книге.</p>
            <p v-if="history.known < history.entries" class="text-secondary small mt-2 mb-0">
                Не заполнены часы у {{ history.entries-history.known }} из {{ history.entries }} записей. В расчёте использованы все указанные объёмы и часы.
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
import {workError} from './workOrderHelpers';
const route=useRoute();
const books=ref([]);
const history=ref(null);
const historyUnit=computed(()=>units.value.find(u=>u.ID===history.value?.UnitID)?.name);
const monthRows=computed(()=>history.value ? [...history.value.months(),history.value] : []);
const number=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:3});
const monthFormat=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric'});
const monthName=key=>monthFormat.format(new Date(Math.floor(key/100),key%100-1,1));
const items=ref([]),units=ref([]),query=ref(''),draft=ref(null),error=ref(''),busy=ref(false),loading=ref(false);
const base=computed(()=>'/agreements/'+route.params.id);
async function load(){
    const path=base.value;
    history.value=null;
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
        books.value=(list?.data||[]).map(b=>b.year*100+Number(b.month))
            .sort((a,b)=>b-a).map(id=>({id,name:monthName(id)}));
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
.monthly-work tbody th{font-weight:400;text-transform:capitalize}
.monthly-work tbody tr:last-child>*{background:#edf5ff;font-weight:600;border-bottom:0}
</style>
