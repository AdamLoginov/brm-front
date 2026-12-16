<template>
    <section class="border rounded-3 bg-white p-3 catalogue">
        <div class="d-flex flex-wrap gap-2 align-items-center mb-3">
            <h1 class="h5 mb-0 me-auto">Перечень работ <span class="text-secondary">{{ items.length }}</span></h1>
            <button class="btn btn-outline-primary btn-sm" @click="edit()">+ Добавить работу</button>
        </div>
        <p v-if="error && !draft" class="text-danger">{{ error }}</p>
        <input v-model="query" type="search" class="form-control form-control-sm mb-2" placeholder="Поиск по названию или позиции">
        <WorkLabelFilters v-slot="{items:filtered}" :labels="items" :query="query" @clear="query=''">
        <div class="table-responsive">
            <table class="table table-sm table-hover align-middle">
                <thead class="table-light"><tr><th>Наименование</th><th>Ед.</th><th class="text-end text-nowrap" title="Сумма часов / суммарный объём">Среднее, чел.-ч/ед.</th><th>Где используется</th><th></th></tr></thead>
                <tbody>
                    <tr v-for="l in filtered" :key="l.ID">
                        <td>{{ l.Name }}</td><td>{{ units.find(u=>u.ID===l.UnitID)?.name||'—' }}</td>
                        <td class="text-end">{{ l.average }}</td>
                        <td>{{ l.Positions||'—' }}</td>
                        <td><button class="btn btn-sm btn-outline-primary" @click="edit(l)">Изменить</button></td>
                    </tr>
                </tbody>
            </table>
        </div>
        <p v-if="!filtered.length" class="text-secondary">{{ loading?'Загрузка…':'Нет работ для отображения' }}</p>
        </WorkLabelFilters>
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
const items=ref([]),units=ref([]),query=ref(''),draft=ref(null),error=ref(''),busy=ref(false),loading=ref(false);
const base=computed(()=>'/agreements/'+route.params.id);
async function load(){
    const path=base.value;
    loading.value=true;
    draft.value=null;
    items.value=[];
    error.value='';
    try{
        const [labels,refs]=await Promise.all([api.get(path+'/work-orders/labels'),api.get(path+'/work-references')]);
        if(path!==base.value)return;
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
</style>
