<!-- новый код chat: общая форма создания и редактирования акта -->
<template>
    <WorkOrderDialog :title="source ? 'Изменить акт' : 'Создать акт выполненных работ'" :busy="busy" @close="$emit('close')">
        <template #icon><span class="act-icon" aria-hidden="true"><i class="bi bi-file-earmark-text"></i></span></template>
        <p v-if="error" class="alert alert-danger" role="alert">{{ error }}</p>
        <p v-else-if="!form" class="text-secondary">Загрузка…</p>
        <fieldset v-if="form" :disabled="busy" class="border-0 p-0">
            <div class="row g-2">
                <label class="col-sm-4">Месяц<input v-model="form.period" type="month" class="form-control form-control-sm" @change="changePeriod"></label>
                <label class="col-sm-4">Номер акта<input v-model.trim="form.number" class="form-control form-control-sm"></label>
                <label class="col-sm-4">Стоимость чел.-ч, ₽<MoneyInput v-model="form.rate" class="form-control form-control-sm"/></label>
                <label class="col-sm-6">Стройка<input v-model="form.construction" class="form-control form-control-sm"></label>
                <label class="col-sm-6">Объект<input v-model="form.object" class="form-control form-control-sm"></label>
                <label v-for="(label,key) in dates" :key="key" class="col-sm-4">{{ label }}<input v-model="form[key]" type="date" class="form-control form-control-sm"></label>
            </div>
            <h3 class="fs-6 border-top pt-3 mt-3">Ведомости объёмов работ</h3>
            <div class="choices border rounded p-2">
                <label v-for="d in options" :key="d.id" class="d-flex gap-2 py-1"><input v-model="form.documents" type="checkbox" class="form-check-input" :value="d.id">{{ d.label }}</label>
                <span v-if="!options.length" class="text-secondary">За выбранный месяц нет доступных ведомостей.</span>
            </div>
            <!-- новый код chat: для смешанного акта выбор ограничен цехами его ведомостей -->
            <label v-if="signerShops.length>1" class="form-label mt-3">Подписанты какого цеха
                <select v-model="form.signer_workshop_id" class="form-select form-select-sm">
                    <option :value="0">{{ legacySignatures ? 'Сохранённые подписи акта' : 'Выберите цех' }}</option>
                    <option v-for="shop in signerShops" :key="shop.ID" :value="shop.ID">{{ shop.name }}</option>
                </select>
            </label>
            <!-- новый код chat: явное получение текущих подписей без изменения сохранённого акта до сохранения -->
            <div v-if="source && signerShops.length" class="mt-2">
                <p v-if="needsSignerChoice" class="text-secondary mb-1">Выберите цех, чтобы заполнить подписи акта.</p>
                <button v-else type="button" class="btn btn-outline-secondary btn-sm" :disabled="form.use_workshop_signers || (signerShops.length>1 && !form.signer_workshop_id)" @click="form.use_workshop_signers=true">Подставить подписантов из настроек цеха</button>
            </div>
            <div v-if="preview?.snapshot.materials?.length" class="mt-3"><h3 class="fs-6">Цены материалов, ₽ за единицу</h3>
                <label v-for="m in preview.snapshot.materials" :key="m.key" class="d-flex gap-3 justify-content-between align-items-center mb-1">{{ m.name }} · {{ m.is_contractor ? 'подрядчика' : 'заказчика' }} · {{ m.unit }}
                    <MoneyInput class="form-control form-control-sm price" :model-value="form.prices[m.key] ?? priceText(m.price)" @update:model-value="form.prices[m.key]=$event"/>
                </label>
            </div>
        </fieldset>
        <div v-if="formError" class="alert alert-danger my-2" role="alert">{{ formError }}</div>
        <CompletedActPaper v-if="preview" class="mt-3" :act="preview"/>
        <template #footer><button class="btn btn-outline-secondary btn-sm" :disabled="busy" @click="$emit('close')">Отмена</button>
            <button class="btn btn-primary btn-sm" :disabled="busy || !form || !form.number || !form.documents.length || !payload || needsSignerChoice" @click="save">Сохранить</button></template>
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
const props=defineProps({agreementId:String,source:Object});
const root='/agreements/'+props.agreementId+'/work-orders', base=root+'/acts';
const emit=defineEmits(['saved','close']);
const busy=ref(false),error=ref('');
const form=ref(null),editing=ref(0),docs=ref([]),preview=ref(null),formError=ref('');
const dates={date:'Дата составления',from:'Период с',to:'Период по'};
// новый код chat: цехи выбранных ведомостей определяются по тем же связям, что и при сохранении.
const references=ref({});
const legacySignatures=computed(()=>{
    const s=props.source?.snapshot;
    return s && !s.signer_workshop && !s.signer_workshop_id && (s.signatures?.passed?.length || s.signatures?.accepted?.length);
});
const signerShops=computed(()=>{
    const {workshops=[],blocks=[],positions=[]}=references.value;
    const ids=new Set();
    for(const id of form.value?.documents||[]){
        const section=props.source?.snapshot.sections.find(sec=>sec.document_id===id);
        const doc=docs.value.find(d=>d.id===id);
        const blockID=doc?.kind==='block'?doc.source_id:positions.find(p=>p.ID===doc?.source_id)?.block_id;
        const sourceID=doc?.kind==='shop'?doc.source_id:blocks.find(b=>b.ID===blockID)?.workshop_id;
        const name=section?.workshop_name || doc?.workshop_name;
        ids.add(section ? section.workshop_id || workshops.find(s=>s.name===name)?.ID : sourceID || workshops.find(s=>s.name===name)?.ID);
    }
    return workshops.filter(shop=>ids.has(shop.ID));
});
const needsSignerChoice=computed(()=>signerShops.value.length>1 && !form.value.signer_workshop_id && !legacySignatures.value);
watch(signerShops,shops=>{
    if(form.value && !shops.some(shop=>shop.ID===form.value.signer_workshop_id))form.value.signer_workshop_id=0;
});
const priceText=v=>v==null?'':moneyInputFromKopecks(v);
onMounted(()=>edit(props.source));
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
        if(d.acts?.length && !d.acts.some(a=>a.id===editing.value))continue; // новый код chat
        items.set(d.id,[d.workshop_name,d.block_name,d.position_label || (d.kind==='block'?'Без позиции':d.kind==='shop'?'Без блока и позиции':d.title)].filter(Boolean).join(' · '));
    }
    if(editing.value && props.source?.period===form.value?.period){
        for(const s of props.source.snapshot.sections)if(!items.has(s.document_id))items.set(s.document_id,s.name);
    }
    return Array.from(items,([id,label])=>({id,label})).sort((a,b)=>a.label.localeCompare(b.label,'ru',{numeric:true}));
});
async function edit(source){
    busy.value=true;error.value='';
    try{
        const [statements,refs]=await Promise.all([api.get(root+'/statement-documents'),api.get('/agreements/'+props.agreementId+'/work-references')]);
        docs.value=statements.data;references.value=refs.data;
        const s=source?.snapshot,now=new Date();
        const period=source?.period || docs.value.map(periodOf).filter(Boolean).sort().pop() || now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
        editing.value=source?.id || 0;preview.value=source;formError.value='';
        const signerID=s?.signer_workshop_id || s?.sections.find(sec=>sec.workshop_name===s.signer_workshop)?.workshop_id || refs.data.workshops?.find(shop=>shop.name===s?.signer_workshop)?.ID || 0;
        form.value={period,number:source?.number || '',version:source?.version || 0,signer_workshop_id:signerID,use_workshop_signers:false,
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
    if(needsSignerChoice.value){preview.value=null;formError.value='';return;}
    if(!input){if(form.value)formError.value='Проверьте суммы. Допускаются рубли и до двух знаков после запятой.';return;}
    let active=true;
    const timer=setTimeout(async()=>{try{const {data}=await api.post(url()+'/preview',input);if(active){preview.value=data;formError.value='';}}
        catch(e){if(active)formError.value=workError(e);}},200);
    cleanup(()=>{active=false;clearTimeout(timer);});
});
async function save(){
    busy.value=true;formError.value='';
    try{const {data}=await api[editing.value?'put':'post'](url(),payload.value);emit('saved',data);}
    catch(e){if(form.value)formError.value=workError(e);else error.value=workError(e);}finally{busy.value=false;}
}
</script>
<style scoped>
.act-icon{display:grid;place-items:center;width:34px;height:34px;border-radius:8px;background:var(--bs-primary-bg-subtle);color:var(--bs-primary);font-size:18px}
.choices{max-height:14rem;overflow:auto}.price{max-width:9rem}
</style>
