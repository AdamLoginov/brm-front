<!-- новый код chat: ввод итогов и предпросмотр распределения до сохранения -->
<template>
    <form class="border rounded-3 bg-light p-3 mb-2" @submit.prevent="apply">
        <fieldset :disabled="busy">
            <div class="row g-2">
                <label class="col-sm-3">Общий объём<input v-model="quantity" inputmode="decimal" class="form-control form-control-sm"></label>
                <label class="col-sm-3">Всего чел.-ч<input v-model="hours" inputmode="decimal" placeholder="Шаг 0,5" class="form-control form-control-sm"></label>
                <label class="col-sm-3">Записи<select v-model="replace" class="form-select form-select-sm">
                    <option :value="false">Заполнить пропуски</option><option :value="true">Пересчитать все строки</option>
                </select></label>
                <label class="col-sm-3">Распределение объёма<select v-model="mode" class="form-select form-select-sm">
                    <option value="equal">Поровну</option><option value="hours">По прежним часам</option>
                </select></label>
            </div>
            <p v-if="hours" class="small mt-2 mb-0">Часы распределяются пропорционально объёму каждой работы.</p>
            <p v-if="quantity && preview.rows.some(r=>r.differentUnit)" class="small mt-2 mb-0">Для строк с другой единицей измерения меняется только объём ведомости.</p>
            <div v-if="preview.error" class="alert alert-warning py-1 mt-2">{{ preview.error }}</div>
            <div v-else-if="quantity || hours" class="table-responsive mt-2"><table class="table table-sm mb-0">
                <thead><tr><th>Дата</th><th>Смена</th><th>Объём · было → станет</th><th>Чел.-ч · было → станет</th></tr></thead>
                <tbody><tr v-for="r in preview.rows" :key="r.id"><td>{{ r.date.split('-').reverse().join('.') }}</td><td>{{ r.shift }}</td>
                    <td>{{ display(r.oldQuantity,3) }} → {{ display(r.quantity || null,3) }}</td><td>{{ display(r.oldHours,2) }} → {{ display(r.hours,2) }}</td></tr></tbody>
                <tfoot><tr><th colspan="2">Итого</th><td>{{ total('quantity',3) }}</td><td>{{ total('hours',2) }}</td></tr></tfoot>
            </table></div>
            <div class="d-flex gap-2 mt-2"><button class="btn btn-primary btn-sm" :disabled="!changed">Применить</button><button type="button" class="btn btn-outline-secondary btn-sm" @click="$emit('cancel')">Отмена</button></div>
        </fieldset>
    </form>
</template>
<script setup>
import {computed,ref} from 'vue';
import {distributionPreview} from './workGroupDistribution.js';
import {quantityDisplay} from './workOrderHelpers.js';
const props=defineProps({rows:Array,busy:Boolean});
const emit=defineEmits(['apply','cancel']);
const quantity=ref(''),hours=ref(''),replace=ref(false),mode=ref('equal');
const preview=computed(()=>{
    try {return {rows:distributionPreview(props.rows,quantity.value,hours.value,replace.value,mode.value)};}
    catch(e){return {rows:[],error:e.message};}
});
const changed=computed(()=>preview.value.rows.some(r=>r.writeQuantity || r.hours!==r.oldHours));
const display=(n,d)=>n==null?'—':quantityDisplay(n,d);
const total=(key,d)=>quantityDisplay(preview.value.rows.reduce((sum,r)=>sum+(r[key]||0),0),d);
function apply(){if(changed.value && !props.busy)emit('apply',preview.value.rows);}
</script>
