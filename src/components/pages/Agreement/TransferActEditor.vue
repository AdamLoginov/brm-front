<!-- новый код chat: реквизиты передачи, свободные акты всех месяцев и ручная сумма материалов -->
<template>
    <WorkOrderDialog :title="source ? 'Изменить акт приёма-передачи' : 'Создать акт приёма-передачи'" icon="bi-file-earmark-text" :busy="busy" @close="$emit('close')">
        <p v-if="error" class="alert alert-danger" role="alert">{{ error }}</p>
        <fieldset :disabled="busy || !ready" class="border-0 p-0">
            <div class="row g-2">
                <label class="col-sm-4">№ акта<input v-model.number="form.number" type="number" min="1" class="form-control form-control-sm"></label>
                <label class="col-sm-4">Период<input v-model="form.period" type="month" class="form-control form-control-sm" @change="setDate"></label>
                <label class="col-sm-4">Дата составления<input v-model="form.date" type="date" class="form-control form-control-sm"></label>
                <!-- новый код chat: реквизиты целиком видны при переносе строк -->
                <label v-for="(label,key) in fields" :key="key" class="col-12">{{ label }}
                    <span class="growing-field">
                        <span aria-hidden="true" class="form-control form-control-sm">{{ form[key] }}&nbsp;</span>
                        <textarea v-model="form[key]" rows="1" class="form-control form-control-sm"></textarea>
                    </span>
                    <small v-if="key==='work_description' && periodText" class="text-secondary">за {{ periodText }}</small>
                </label>
            </div>
            <h3 class="fs-6 border-top pt-3 mt-3">Акты выполненных работ</h3>
            <div class="choices border rounded p-2">
                <label v-for="a in options" :key="a.id" class="d-flex gap-2 py-1"><input v-model="form.acts" class="form-check-input" type="checkbox" :value="a.id">№ {{ a.number }} · {{ a.period }} · {{ a.object || '—' }}</label>
                <span v-if="!options.length" class="text-secondary">Свободных актов пока нет.</span>
            </div>
            <!-- новый код chat: сумма материалов определяется выбранными актами -->
            <div class="mt-3">Материалы подрядчика: <strong>{{ money(kopecks) }} ₽</strong></div>
            <small v-if="source && source.materials !== kopecks" class="text-secondary">В сохранённом акте — {{ money(source.materials) }} ₽. При сохранении будет использована сумма из выбранных актов.</small>
            <div class="rounded bg-body-tertiary p-2 mt-3 d-flex flex-wrap gap-3">
                <span>Работы: {{ money(labor) }} ₽</span><strong>Итого: {{ money(total) }} ₽</strong><span>В том числе НДС 22%: {{ money(Math.round(total*22/122)) }} ₽</span>
            </div>
        </fieldset>
        <template #footer><button class="btn btn-outline-secondary btn-sm" :disabled="busy" @click="$emit('close')">Отмена</button>
            <button class="btn btn-primary btn-sm" :disabled="busy || !ready || !valid" @click="save">Сохранить</button></template>
    </WorkOrderDialog>
</template>
<script setup>
import {computed,ref,onMounted} from 'vue';
import api from '../../../api';
import WorkOrderDialog from './WorkOrderDialog.vue';


import {workError} from './workOrderHelpers';
const props=defineProps({agreementId:String,source:Object}),emit=defineEmits(['close','saved']);
const root='/agreements/'+props.agreementId;
const fields={contractor:'Исполнитель',customer:'Заказчик',basis:'Основание',work_description:'Наименование работ'};
const s=props.source,now=new Date();
const form=ref({number:s?.number || '',period:s?.period || now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0'),date:s?.date || '',
    contractor:s?.contractor ?? 'ООО «БайкалРемМонтаж»',customer:s?.customer || '',basis:s?.basis || '',work_description:s?.work_description ?? 'Выполнение работ по договору',
    acts:s?.sources.map(a=>a.id) || [],version:s?.version || 0});
const options=ref([]),busy=ref(false),ready=ref(false),error=ref('');
// новый код chat: период дописывается при печати и не дублируется в сохранённом тексте.
const periodText=computed(()=>form.value.period ? new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric'}).format(new Date(form.value.period+'-01T12:00:00')) : '');
function setDate(){const [y,m]=form.value.period.split('-').map(Number);if(y && m)form.value.date=form.value.period+'-'+new Date(y,m,0).getDate();}
if(!s)setDate();
const kopecks=computed(()=>form.value.acts.reduce((sum,id)=>{
    const act=s?.sources.find(a=>a.id===id) ?? options.value.find(a=>a.id===id);
    return sum+(act?.contractor_materials || 0);
},0));
// новый код chat: суммируем часы по ставке до округления строки до копеек.
const labor=computed(()=>{
    const hoursByRate=new Map();
    for(const id of form.value.acts){
        const act=s?.sources.find(a=>a.id===id) ?? options.value.find(a=>a.id===id);
        if(act)hoursByRate.set(act.rate,(hoursByRate.get(act.rate)||0)+act.hours);
    }
    let sum=0n;
    for(const [rate,hours] of hoursByRate)sum+=(BigInt(rate)*BigInt(hours)+50n)/100n;
    return Number(sum);
});
const total=computed(()=>labor.value+kopecks.value);
const valid=computed(()=>Number.isInteger(form.value.number) && form.value.number>0 && form.value.period && form.value.date && form.value.acts.length && Number.isSafeInteger(total.value));
const money=v=>Number.isFinite(v)?(v/100).toLocaleString('ru-RU',{minimumFractionDigits:2}):'—';
onMounted(async()=>{
    busy.value=true;
    try{
        const [acts,agreement]=await Promise.all([api.get(root+'/work-orders/acts'),api.get(root)]);
        options.value=acts.data.filter(a=>!a.transfer_id || a.transfer_id===s?.id);
        if(!s){form.value.customer=agreement.data.customer || '';form.value.basis='Договор подряда № '+agreement.data.number;}
        // новый код chat: начальные реквизиты договора ГМЗ.
        if(!s && String(agreement.data.number).trim()==='100-10-05/53230'){
            form.value.basis='Договор подряда № 100-10-05/53230 от 22.06.2026г.';
            form.value.customer='ПАО "ППГХО" ИНН 7530000048, КПП 75300210021, 674673, Забайкальский край, Краснокаменский район, г. Краснокаменск, пр-т Строителей, 11.';
            form.value.contractor='ООО «БайкалРемМонтаж» ИНН 3812085324, КПП 380801001, 664025 г. Иркутск, ул. Ленина, стр. 18, оф. 318.';
            form.value.work_description='Выполнение работ по текущему ремонту оборудования ГМЗ ПАО "ППГХО", по Договору подряда № 100-10-05/53230 от 22.06.2026г.,';
        }
        ready.value=true;
    }catch(e){error.value=workError(e);}finally{busy.value=false;}
});
async function save(){
    busy.value=true;error.value='';
    try{const base=root+'/work-orders/transfers';const {data}=await api[s?'put':'post'](s?base+'/'+s.id:base,form.value);emit('saved',data);}
    catch(e){error.value=workError(e);}finally{busy.value=false;}
}
</script>
<style scoped>
.choices{max-height:14rem;overflow:auto}
/* новый код chat: скрытая копия задаёт высоту поля по его содержимому */
.growing-field{display:grid}
.growing-field > *{grid-area:1/1;white-space:pre-wrap;overflow-wrap:anywhere;min-width:0}
.growing-field > span{visibility:hidden}
.growing-field textarea{resize:none;overflow:hidden}
</style>
