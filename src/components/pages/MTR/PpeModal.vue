<!-- --------- новый код chat: одна вещь СИЗ, размер, категория, цена и ответственный -->
<template>
    <Teleport to="body">
        <div ref="element" class="modal ppe-modal" tabindex="-1" aria-labelledby="ppe-title" aria-hidden="true">
            <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
                <form class="modal-content rounded-3" @submit.prevent="save">
                    <div class="modal-header"><h2 id="ppe-title" class="modal-title">{{ group ? 'Изменить группу СИЗ' : recordID ? 'Изменить СИЗ' : 'Добавить СИЗ' }}</h2><button type="button" class="btn-close" :disabled="busy || pending" aria-label="Закрыть" @click="close"></button></div>
                    <div class="modal-body">
                        <div v-if="error" class="alert alert-danger py-2" role="alert">{{ error }}</div>
                        <fieldset :disabled="busy" class="border-0 p-0 m-0">
                            <div class="row g-3">
                                <div v-if="group" class="col-12 small text-secondary">
                                    Общие поля изменятся у всех экземпляров группы, включая выданные. Закреплено {{ group.assigned }} шт. Сотрудники и даты выдачи сохранятся.
                                    <label v-for="field in group.mixed" :key="field.key" class="d-block mt-1">
                                        <input type="checkbox" class="form-check-input me-1" v-model="group.overwrite[field.key]">Задать одно значение для всех · {{ field.label }}
                                    </label>
                                </div>
                                <div class="col-12"><label for="ppe-name" class="form-label">Наименование</label><input id="ppe-name" v-model="form.name" required maxlength="500" class="form-control form-control-sm"></div>
                                <div v-if="applyField('agreement_id')" class="col-12"><div class="form-label" id="ppe-agreement-label">Договор</div>
                                    <MultiSelect v-model="selectedAgreement" :options="agreementOptions" label-key="label" search-key="search"
                                        :multiple="false" searchable plain-selection portal :disabled="busy || !!agreementId"
                                        aria-labelledby="ppe-agreement-label" placeholder="Выберите договор" search-placeholder="Поиск по названию или номеру" />
                                </div>
                                <div class="col-12"><PpeDirectory v-if="session" category :key="'category-'+session" v-model="form.category_id" :disabled="busy" @pending="pending=$event" @changed="emit('saved')" /></div>
                                <div class="col-sm-6"><PpeDirectory v-if="session" :key="session" v-model="form.size_id" :disabled="busy" @pending="pending=$event" @changed="emit('saved')" /></div>
                                <div class="col-sm-6"><div class="form-label">Сезон</div><MultiSelect v-model="season" :options="seasons" label-key="name" :multiple="false" :searchable="false" plain-selection :disabled="busy" placeholder="Выберите сезон" /></div>
                                <div class="col-6"><label for="ppe-quantity" class="form-label">{{ group ? 'Свободно, шт.' : 'Количество' }}</label><input id="ppe-quantity" v-model.number="form.quantity" type="number" :min="group?.assigned ? 0 : 1" step="1" max="9007199254740991" required class="form-control form-control-sm"><small v-if="group && form.quantity < group.free" class="text-danger">Будет списано {{ group.free-form.quantity }} шт. из свободных, начиная с последних добавленных.</small></div>
                                <div v-if="applyField('price_kopecks')" class="col-6"><label for="ppe-price" class="form-label">Цена, ₽</label><MoneyInputComponent id="ppe-price" v-model="form.price" required class="form-control form-control-sm" /></div>
                                <div v-if="recordID && !group" class="col-12">
                                    <div class="form-label">Ответственный сотрудник</div>
                                    <div v-if="busy" class="form-control form-control-sm">{{ selectedLabel }}</div>
                                    <MultiSelect v-else v-model="selectedEmployee" :options="availableEmployees" :multiple="false" :plain-selection="true" :label-key="employeeLabel" placeholder="Не закреплён" search-placeholder="Поиск по ФИО" />
                                    <button v-if="form.employee_card_id" type="button" class="btn btn-sm btn-link p-0 mt-1" @click="form.employee_card_id=null">Снять закрепление</button>
                                    <template v-if="form.employee_card_id">
                                        <label class="form-label mt-2 d-block" for="ppe-issue-date">Дата выдачи</label>
                                        <input id="ppe-issue-date" v-model="form.issue_date" type="date" class="form-control form-control-sm">
                                    </template>
                                </div>
                                <div v-if="applyField('used')" class="col-12">
                                    <label class="d-flex align-items-center justify-content-between gap-2 bg-body-tertiary rounded-3 px-3 py-1">
                                        <span><span class="d-block fw-medium">Б/У</span><small class="text-secondary">СИЗ уже было в использовании</small></span>
                                        <span class="form-check form-switch mb-0"><input v-model="form.used" class="form-check-input" type="checkbox" role="switch" aria-label="Б/У"></span>
                                    </label>
                                </div>
                            </div>
                        </fieldset>
                    </div>
                    <div class="modal-footer" :inert="pending"><button type="button" class="btn btn-outline-secondary btn-sm" :disabled="busy" @click="close">Отмена</button><button type="submit" class="btn btn-primary btn-sm" :disabled="busy">{{ busy ? 'Сохранение…' : 'Сохранить' }}</button></div>
                </form>
            </div>
        </div>
    </Teleport>
</template>
<script setup>
// --------- новый код chat: денежное поле передаёт строку, без float-преобразования
import { computed, reactive, ref, onBeforeUnmount } from 'vue';
import { Modal } from 'bootstrap/dist/js/bootstrap.bundle.min.js';
import api from '../../../api';
import PpeDirectory from './PpeSizes.vue';
const session=ref(0),pending=ref(false);
import {dateKey} from '../orderSummary';
import MoneyInputComponent from '../../MoneyInputComponent.vue';
import MultiSelect from '../../MultiSelect.vue';
const props=defineProps({agreementId:{type:[Number,String],default:null},agreements:{type:Array,default:()=>[]},employees:{type:Array,default:()=>[]}});
const emit=defineEmits(['saved']);
const element=ref(null),recordID=ref(null),busy=ref(false),error=ref('');
const form=reactive({name:'',size_id:null,category_id:null,quantity:1,used:false,category:'',price:'0',agreement_id:null,employee_card_id:null,issue_date:''});
let modal,disposed=false;
const employeeLabel=employee=>[employee.surname,employee.name,employee.middle_name].filter(Boolean).join(' ') || `Сотрудник № ${employee.ID}`;
const availableEmployees=computed(()=>props.employees.filter(row=>!row.status).sort((a,b)=>employeeLabel(a).localeCompare(employeeLabel(b),'ru')));
const seasons=[{ID:'summer',name:'Летний'},{ID:'winter',name:'Зимний'},{ID:'demiseason',name:'Демисезонный'}];
const selectedAgreement=computed({
    get:()=>form.agreement_id?[Number(form.agreement_id)]:[],
    set:ids=>{form.agreement_id=ids[0]??null;}
});
const agreementOptions=computed(()=>{
    const options=props.agreements.map(item=>({
        ID:Number(item.ID),
        label:item.short_name || item.name || 'Договор № '+item.ID,
        search:[item.number,item.name,item.short_name].filter(Boolean).join(' ')
    }));
    const id=selectedAgreement.value[0];
    if(id && !options.some(item=>item.ID===id))options.push({ID:id,label:'Договор № '+id});
    return options;
});
const season=computed({get:()=>form.category?[form.category]:[],set:ids=>{form.category=ids[0]||'';}});
const selectedEmployee=computed({get:()=>form.employee_card_id?[form.employee_card_id]:[],set:ids=>{if(form.employee_card_id!==ids[0])form.issue_date=dateKey(new Date());form.employee_card_id=ids[0]||null;}});
const selectedLabel=computed(()=>{const employee=props.employees.find(row=>row.ID===form.employee_card_id);return employee?employeeLabel(employee):'Не закреплён';});
const group=ref(null);
const applyField=key=>!group.value || group.value.overwrite[key]!==false;
const open=(row=null,items=null)=>{
    if(busy.value)return;
    recordID.value=row?.ID||null;error.value='';
    const cents=BigInt(row?.price_kopecks||0);
    Object.assign(form,{name:row?.name||'',size_id:row?.size_id||null,category_id:row?.category_id||null,quantity:row?.quantity??1,used:!!row?.used,category:row?.category||'',price:`${cents/100n}.${String(cents%100n).padStart(2,'0')}`,agreement_id:props.agreementId?Number(props.agreementId):row?.agreement_id||null,employee_card_id:row?.employee_card_id||null,issue_date:row?.issue_date||''});
    group.value=null;
    if(items){
        const mixed=[{key:'agreement_id',label:'Договор'},{key:'price_kopecks',label:'Цена'},{key:'used',label:'Б/У'}]
            .filter(({key})=>items.some(item=>item[key]!==row[key]));
        const count=assigned=>items.reduce((sum,item)=>sum+(!!item.employee_card_id===assigned?Number(item.quantity??1):0),0);
        group.value={ids:items.map(item=>item.ID),oldName:row.name,free:count(false),assigned:count(true),mixed,overwrite:Object.fromEntries(mixed.map(field=>[field.key,false]))};
        form.quantity=group.value.free;
    }
    session.value++;
    modal ||= new Modal(element.value,{backdrop:'static',keyboard:false});modal.show();
};
const close=()=>{if(!busy.value && !pending.value)modal?.hide();};
const save=async()=>{
    if(busy.value || pending.value)return;
    const price=String(form.price).trim().replace(',','.');
    if(group.value && form.quantity>group.value.free && group.value.mixed.some(field=>!applyField(field.key))){
        error.value='Для увеличения остатка задайте общие значения различающихся полей или добавьте отдельную партию через «Добавить СИЗ».';return;
    }
    if(group.value && form.quantity-group.value.free>10000){error.value='За один раз можно добавить до 10 000 единиц.';return;}
    if(!form.name.trim() || !form.agreement_id || (!group.value && !form.category) || !/^\d+(\.\d{1,2})?$/.test(price)){
        error.value='Укажите наименование, договор, сезон и неотрицательную цену до копеек.';return;
    }
    const [rubles,cents='']=price.split('.');
    if(BigInt(rubles)*100n+BigInt(cents.padEnd(2,'0'))>9007199254740991n){error.value='Слишком большая цена.';return;}
    busy.value=true;error.value='';
    try{
        const payload={...form,name:form.name.trim(),price,agreement_id:Number(form.agreement_id)};
        if(group.value){
            const {ids,oldName,free}=group.value;
            const edit={previous_free:free,quantity:form.quantity,category:form.category,category_id:form.category_id,size_id:form.size_id,
                agreement_id:applyField('agreement_id')?payload.agreement_id:null,price:applyField('price_kopecks')?price:null,used:applyField('used')?form.used:null};
            await api.patch('/ppe/rename',{ids,old_name:oldName,name:payload.name,edit});
        }else if(recordID.value)await api.put(`/ppe/${recordID.value}`,payload);else await api.post('/ppe',payload);
        if(disposed)return;modal?.hide();emit('saved');
    }catch(err){if(!disposed)error.value=typeof err.response?.data==='string'?err.response.data.trim():'Не удалось сохранить СИЗ.';}
    finally{busy.value=false;}
};
defineExpose({open});
onBeforeUnmount(()=>{disposed=true;modal?.hide();modal?.dispose();});
// --------- конец нового кода chat
</script>
<style scoped>
/* новый код chat: форма в стиле инструментов */
.ppe-modal { font-size:13px; color:#000; }
.modal-title { font-size:17px; font-weight:600; }
.form-label { font-size:13px; font-weight:500; margin-bottom:5px; }
.form-control, .form-select, .btn { font-size:13px; }
.modal-body { overflow:visible; }
.modal-dialog-scrollable .modal-content { overflow:visible; }
@media (max-height: 820px), (max-width: 575px) {
    .modal-body { overflow-y:auto; }
}
.modal-footer { background:#f8f9fa; }
</style>
<!-- --------- конец нового кода chat -->
