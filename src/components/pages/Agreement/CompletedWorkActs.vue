<!-- новый код chat: акты договора и выбор сохранённых ведомостей -->
<template>
    <div class="d-flex flex-wrap gap-2 my-3">
        <select v-if="list.length" v-model="selected" class="form-select form-select-sm w-auto" aria-label="Акт" :disabled="busy" @change="openAct">
            <option v-for="item in list" :key="item.id" :value="item.id">Акт № {{ item.number }} · {{ item.period }}</option>
        </select>
        <button class="btn btn-primary btn-sm" :disabled="busy" @click="edit(null)">Создать акт</button>
        <template v-if="act">
            <button class="btn btn-outline-primary btn-sm" :disabled="busy" @click="edit(act)">Изменить</button>
            <button class="btn btn-outline-primary btn-sm" :disabled="busy" @click="download">Скачать Excel</button>
            <button class="btn btn-outline-danger btn-sm" :disabled="busy" @click="remove">Удалить</button>
        </template>
    </div>
    <div v-if="error" class="alert alert-danger">{{ error }}</div>
    <CompletedActPaper v-if="act" :act="act"/>
    <p v-else-if="!busy && !error" class="text-secondary">Сохранённых актов пока нет.</p>
    <WorkOrderDialog v-if="form" :title="editing ? 'Изменить акт' : 'Создать акт выполненных работ'" :busy="busy" @close="form=null">
        <fieldset :disabled="busy" class="border-0 p-0">
            <div class="row g-2">
                <label class="col-sm-4">Месяц<input v-model="form.period" type="month" class="form-control form-control-sm" @change="changePeriod"></label>
                <label class="col-sm-4">Номер акта<input v-model.trim="form.number" class="form-control form-control-sm"></label>
                <label class="col-sm-4">Стоимость чел.-ч, ₽<MoneyInput v-model="form.rate" class="form-control form-control-sm"/></label>
                <label class="col-sm-6">Стройка<input v-model="form.construction" class="form-control form-control-sm"></label>
                <label class="col-sm-6">Объект<input v-model="form.object" class="form-control form-control-sm"></label>
                <label v-for="(label,key) in dates" :key="key" class="col-sm-4">{{ label }}<input v-model="form[key]" type="date" class="form-control form-control-sm"></label>
            </div>
            <h3 class="fs-6 mt-3">Ведомости объёмов работ</h3>
            <div class="choices border rounded p-2">
                <label v-for="d in options" :key="d.id" class="d-flex gap-2 py-1"><input v-model="form.documents" type="checkbox" class="form-check-input" :value="d.id">{{ d.label }}</label>
                <span v-if="!options.length" class="text-secondary">За выбранный месяц ведомостей нет.</span>
            </div>
            <div v-if="preview?.snapshot.materials?.length" class="mt-3"><h3 class="fs-6">Цены материалов, ₽ за единицу</h3>
                <label v-for="m in preview.snapshot.materials" :key="m.key" class="d-flex gap-3 justify-content-between align-items-center mb-1">{{ m.name }} · {{ m.unit }}
                    <MoneyInput class="form-control form-control-sm price" :model-value="form.prices[m.key] ?? priceText(m.price)" @update:model-value="form.prices[m.key]=$event"/>
                </label>
            </div>
        </fieldset>
        <div v-if="formError" class="alert alert-danger my-2" role="alert">{{ formError }}</div>
        <CompletedActPaper v-if="preview" class="mt-3" :act="preview"/>
        <template #footer><button class="btn btn-outline-secondary btn-sm" :disabled="busy" @click="form=null">Отмена</button>
            <button class="btn btn-primary btn-sm" :disabled="busy || !form.number || !form.documents.length || !payload" @click="save">Сохранить</button></template>
    </WorkOrderDialog>
</template>
<script setup>
import {computed,onMounted,ref,watch} from 'vue';
import api from '../../../api';
import MoneyInput from '../../MoneyInputComponent.vue';
import {moneyInputFromKopecks} from '../../../utils/moneyInput';
import {workError} from './workOrderHelpers';
import WorkOrderDialog from './WorkOrderDialog.vue';
import CompletedActPaper from './CompletedActPaper.vue';
const props=defineProps({agreementId:String});
const root='/agreements/'+props.agreementId+'/work-orders', base=root+'/acts';
const list=ref([]),selected=ref(0),act=ref(null),busy=ref(false),error=ref('');
const form=ref(null),editing=ref(0),docs=ref([]),preview=ref(null),formError=ref('');
const dates={date:'Дата составления',from:'Период с',to:'Период по'};
const priceText=v=>v==null?'':moneyInputFromKopecks(v);
async function openAct(){
    busy.value=true;act.value=null;error.value='';
    try{if(selected.value)act.value=(await api.get(base+'/'+selected.value)).data;}
    catch(e){error.value=workError(e);}finally{busy.value=false;}
}
async function reload(id){
    list.value=(await api.get(base)).data;
    selected.value=id || list.value[0]?.id || 0;
    await openAct();
}
onMounted(async()=>{busy.value=true;try{await reload(0);}catch(e){error.value=workError(e);busy.value=false;}});
function changePeriod(){
    const f=form.value;
    if(!/^\d{4}-\d{2}$/.test(f.period))return;
    const [y,m]=f.period.split('-').map(Number);
    f.from=f.period+'-01';f.to=f.period+'-'+new Date(y,m,0).getDate();f.date=f.to;
    f.documents=[];f.prices={};
}
function periodOf(d){
    const match=d.title?.match(/\b\d{2}\.(\d{2})\.(\d{4})/);
    return d.period || (match?match[2]+'-'+match[1]:'');
}
const options=computed(()=>{
    const items=new Map();
    for(const d of docs.value.filter(d=>periodOf(d)===form.value?.period)){
        items.set(d.id,[d.workshop_name,d.block_name,d.position_label || (d.kind==='block'?'Без позиции':d.kind==='shop'?'Без блока и позиции':d.title)].filter(Boolean).join(' · '));
    }
    if(editing.value && act.value?.period===form.value?.period){
        for(const s of act.value.snapshot.sections)if(!items.has(s.document_id))items.set(s.document_id,s.name);
    }
    return Array.from(items,([id,label])=>({id,label})).sort((a,b)=>a.label.localeCompare(b.label,'ru',{numeric:true}));
});
async function edit(source){
    busy.value=true;error.value='';
    try{
        docs.value=(await api.get(root+'/statement-documents')).data;
        const s=source?.snapshot,now=new Date();
        const period=source?.period || docs.value.map(periodOf).filter(Boolean).sort().pop() || now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
        editing.value=source?.id || 0;preview.value=source;formError.value='';
        form.value={period,number:source?.number || '',version:source?.version || 0,
            construction:s?.construction || '',object:s?.object || '',rate:priceText(s?.rate ?? 263241),
            date:s?.date,from:s?.from,to:s?.to,documents:s?.sections.map(x=>x.document_id) || [],
            prices:Object.fromEntries((s?.materials || []).map(m=>[m.key,priceText(m.price)]))};
        if(!source)changePeriod();
    }catch(e){error.value=workError(e);}finally{busy.value=false;}
}
function kopecks(text){
    if(!/^\d+(?:\.\d{0,2})?$/.test(text))throw Error();
    const [rub,kop='']=text.split('.');
    const value=Number(rub+kop.padEnd(2,'0'));
    if(!Number.isSafeInteger(value))throw Error();
    return value;
}
const payload=computed(()=>{
    const f=form.value;if(!f)return null;
    try{return {...f,rate:kopecks(f.rate),documents:[...f.documents],prices:Object.fromEntries(Object.entries(f.prices).map(([k,v])=>[k,v===''?null:kopecks(v)]))};}catch{return null;}
});
const url=()=>base+(editing.value?'/'+editing.value:'');
watch(payload,(input,_,cleanup)=>{
    if(!input){if(form.value)formError.value='Проверьте суммы. Допускаются рубли и до двух знаков после запятой.';return;}
    let active=true;
    const timer=setTimeout(async()=>{try{const {data}=await api.post(url()+'/preview',input);if(active){preview.value=data;formError.value='';}}
        catch(e){if(active)formError.value=workError(e);}},200);
    cleanup(()=>{active=false;clearTimeout(timer);});
});
async function save(){
    busy.value=true;formError.value='';
    try{const {data}=await api[editing.value?'put':'post'](url(),payload.value);form.value=null;await reload(data.id);}
    catch(e){if(form.value)formError.value=workError(e);else error.value=workError(e);}finally{busy.value=false;}
}
async function remove(){
    if(!confirm('Удалить акт № '+act.value.number+'?'))return;
    busy.value=true;
    try{await api.delete(base+'/'+selected.value);await reload(0);}catch(e){error.value=workError(e);}finally{busy.value=false;}
}
async function download(){
    busy.value=true;
    try{const {data}=await api.get(base+'/'+selected.value+'/excel',{responseType:'blob'});
        const link=document.createElement('a');link.href=URL.createObjectURL(data);link.download='Акт № '+act.value.number+'.xlsx';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
    }catch(e){error.value=workError(e);}finally{busy.value=false;}
}
</script>
<style scoped>.choices{max-height:14rem;overflow:auto}.price{max-width:9rem}</style>
