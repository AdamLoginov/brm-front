<template>
    <WorkOrderDialog compact :title="title+' · размещение'" icon="bi-sliders" :busy="busy" @close="close">
        <p class="text-secondary mb-3">Размер, положение и исходный наклон берутся из Word. Для каждого документа выбирается случайное значение из каждого диапазона.</p>
        <div class="row g-2 small text-secondary mb-1" aria-hidden="true">
            <div class="col-6">Параметр</div><div class="col-3">От</div><div class="col-3">До</div>
        </div>
        <div v-for="axis in axes" :key="axis.key" class="row g-2 align-items-center mb-2">
            <span class="col-6 fw-semibold">{{ axis.name }}</span>
            <div v-for="(end,i) in ['From','To']" :key="end" class="col-3">
                <input type="number" step="any" class="form-control form-control-sm"
                    v-model.number="draft[axis.key+end]" :disabled="busy" :aria-label="axis.name+(i?' до':' от')"
                    :class="{'is-invalid':!valid(axis)}">
            </div>
        </div>
        <div class="bg-light rounded p-2 small mt-3">
            Плюс сдвигает вправо и вниз, поворачивает по часовой стрелке. Минус действует в обратную сторону.
            Для постоянного значения укажите два одинаковых числа. Два нуля сохраняют положение из Word.
        </div>
        <div v-if="!correct" class="text-danger mt-2" role="alert">Заполните диапазоны по возрастанию. Поворот допускается от −180° до +180°.</div>
        <div v-if="error" class="text-danger mt-2" role="alert">{{ error }}</div>
        <template #footer>
            <button type="button" class="btn btn-sm btn-outline-secondary me-auto" :disabled="busy" @click="draft=defaults()">Как в Word</button>
            <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="busy" @click="close">Отмена</button>
            <button type="button" class="btn btn-sm btn-primary" :disabled="busy || !correct" @click="apply">Сохранить</button>
        </template>
    </WorkOrderDialog>
</template>

<script setup>
import {computed,ref} from 'vue'
import WorkOrderDialog from './Agreement/WorkOrderDialog.vue'

const props=defineProps({title:String,settings:Object,save:Function})
const emit=defineEmits(['close'])
const axes=[
    {key:'x',name:'По горизонтали, мм'},
    {key:'y',name:'По вертикали, мм'},
    {key:'angle',name:'Поворот, °'}
]
const defaults=()=>({xFrom:0,xTo:0,yFrom:0,yTo:0,angleFrom:0,angleTo:0})
const draft=ref({...defaults(),...props.settings}),busy=ref(false),error=ref('')
function valid({key}){
    const from=draft.value[key+'From'],to=draft.value[key+'To']
    return Number.isFinite(from) && Number.isFinite(to) && from<=to &&
        (key!=='angle' || (from>=-180 && to<=180))
}
const correct=computed(()=>axes.every(valid))
function close(){
    if(!busy.value)emit('close')
}
async function apply(){
    if(!correct.value || busy.value)return
    busy.value=true
    try{
        await props.save({...draft.value})
        emit('close')
    }catch{error.value='Не удалось сохранить настройки. Проверьте соединение и актуальность шаблона.'}
    finally{busy.value=false}
}
</script>
