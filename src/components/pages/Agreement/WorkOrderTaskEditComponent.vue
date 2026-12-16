<!-- --------- новый код chat: редактирование одной работы внутри окна расшифровки -->
<template>
    <form class="task-editor bg-white rounded-bottom" @submit.prevent="save">
        <fieldset :disabled="busy" class="border-0 p-0">
            <section class="p-3">
                <div class="d-flex align-items-center justify-content-between gap-2 mb-3">
                    <h3 class="editor-title"><i class="bi bi-pencil-square"></i>Изменить работу</h3>
                    <label class="form-check form-switch mb-0" :class="form.accounted?'text-danger':'text-secondary'">
                        <input v-model="form.accounted" type="checkbox" class="form-check-input" role="switch">Не учтён
                    </label>
                </div>
                <div class="row g-3">
                    <label class="col-12"><span class="form-label d-block">Наименование работы</span><textarea v-model="form.name" required maxlength="500" class="form-control form-control-sm" rows="2"></textarea></label>
                    <label class="col-4"><span class="form-label d-block">Ед. изм.</span><select v-model="form.unit_id" class="form-select form-select-sm"><option :value="0">—</option><option v-for="unit in refs.units" :key="unit.ID" :value="unit.ID">{{ unit.name }}</option></select></label>
                    <label class="col-4"><span class="form-label d-block">Объём</span><QuantityInputComponent v-model="form.quantity" :precision="3" class="form-control form-control-sm" placeholder="—" /></label> <!-- новый код chat: до трёх знаков при редактировании -->
                    <label class="col-4"><span class="form-label d-block">Чел.-ч</span><QuantityInputComponent v-model="form.hours" class="form-control form-control-sm" placeholder="—" /></label>
                    <div class="col-sm-8">
                        <span class="form-label d-block">Позиция</span>
                        <MultiSelect v-model="positionSelection" portal open-down plain-selection :multiple="false"
                            :options="positions" value-key="ID" label-key="title" :disabled="busy"
                            placeholder="—" search-placeholder="Поиск по номеру или названию позиции" />
                    </div>
                    <label class="col-sm-4"><span class="form-label d-block">Блок</span><select v-model="form.block_id" class="form-select form-select-sm" @change="form.position_id=0"><option :value="0">—</option><option v-for="block in blocks" :key="block.ID" :value="block.ID">{{ block.name }}</option></select></label>
                </div>
            </section>
            <section class="border-top p-3">
                <div class="d-flex align-items-center justify-content-between flex-wrap gap-2">
                    <h4 class="editor-title"><i class="bi bi-box-seam"></i>Материалы <span class="text-secondary fw-normal">{{ form.materials.length }}</span></h4>
                    <button type="button" class="btn btn-outline-primary btn-sm" @click="form.materials.push({material_id:0,quantity:''})">
                        <i class="bi bi-plus-lg me-1"></i>Добавить материал
                    </button>
                </div>
                <div v-for="(usage,index) in form.materials" :key="index" class="material-row mt-2">
                    <WorkOrderMaterialSelect v-model="usage.material_id" :materials="availableMaterials" :unit-name="unitName" aria-label="Материал" />
                    <QuantityInputComponent v-model="usage.quantity" :precision="3" required class="form-control form-control-sm" placeholder="Кол-во" aria-label="Количество материала" />
                    <button type="button" class="btn btn-outline-danger btn-sm" aria-label="Убрать материал" @click="removeMaterial(index)"><i class="bi bi-trash"></i></button>
                </div>
            </section>
            <div v-if="error" class="alert alert-danger mx-3 py-2" role="alert">{{ error }}</div>
            <footer class="d-flex justify-content-end gap-2 px-3 py-2 bg-light border-top rounded-bottom">
                <button type="button" class="btn btn-outline-secondary btn-sm" @click="$emit('cancel')">Отмена</button>
                <button type="submit" class="btn btn-primary btn-sm px-3"><i class="bi bi-check2 me-1"></i>{{ busy?'Сохранение…':'Сохранить' }}</button>
            </footer>
        </fieldset>
    </form>
</template>
<script setup>
import {reactive,ref,computed} from 'vue';
import api from '../../../api';
import QuantityInputComponent from '../../QuantityInputComponent.vue';
import {quantityText,workError,workQuantity} from './workOrderHelpers'; // новый код chat: объёмы до тысячных
import WorkOrderMaterialSelect from './WorkOrderMaterialSelect.vue'; // новый код chat
import MultiSelect from '../../MultiSelect.vue';
const props=defineProps({agreementId:[String,Number],row:Object,refs:Object,materials:Array});
const emit=defineEmits(['saved','cancel','busy']);
const busy=ref(false),error=ref('');
const task=props.row.task;
const form=reactive({name:task.name,accounted:!!task.accounted,unit_id:task.unit_id,quantity_precision:workQuantity(task)%10 ? 3 : 2,quantity:workQuantity(task)?quantityText(workQuantity(task),3):'',hours:task.hours_not_specified?'':quantityText(task.hours_hundredths,2),block_id:task.block_id||props.refs.positions.find(p=>p.ID===task.position_id)?.block_id||0,position_id:task.position_id,materials:(task.materials||[]).map(m=>({material_id:m.material_id,quantity:quantityText(m.quantity_thousandths)}))});
const version=props.row.shift.version;
// Сравниваем и вложенные строки материалов, включая добавление и удаление.
const isEmptyMaterial=usage=>!usage.material_id && !String(usage.quantity??'').trim();
const formSnapshot=()=>JSON.stringify({...form,materials:form.materials.filter(usage=>!isEmptyMaterial(usage))});
const initialForm=formSnapshot();
const hasChanges=computed(()=>formSnapshot()!==initialForm);
defineExpose({hasChanges});
const blocks=computed(()=>props.refs.blocks.filter(b=>b.workshop_id===props.row.shift.workshop_id));
// Сравниваем числовые части номера, в том числе после дроби.
const positionOrder=new Intl.Collator('ru',{numeric:true,sensitivity:'base'});
const positions=computed(()=>[
    {ID:0,title:'Без позиции'},
    ...props.refs.positions.filter(p=>blocks.value.some(b=>b.ID===p.block_id))
        .sort((a,b)=>positionOrder.compare(a.number,b.number)||positionOrder.compare(a.name,b.name))
        .map(p=>({...p,title:p.number+' · '+p.name}))
]);
const positionSelection=computed({
    get:()=>form.position_id?[form.position_id]:[],
    set:ids=>{
        const position=positions.value.find(p=>p.ID===ids[0]);
        form.position_id=position?.ID||0;
        if(form.position_id)form.block_id=position.block_id;
    }
});
const unitName=id=>props.refs.units.find(u=>u.ID===id)?.name||'—';
const availableMaterials=computed(()=>props.materials.filter(m=>m.workshop_id===props.row.shift.workshop_id).map(m=>({...m,available:m.balance == null ? null : m.balance+(task.materials||[]).filter(u=>u.material_id===m.ID).reduce((sum,u)=>sum+u.quantity_thousandths,0)})));
const removeMaterial=index=>{
    const usage=form.materials[index];
    if(isEmptyMaterial(usage) || confirm('Убрать материал из работы? Изменение применится после сохранения.')){
        form.materials.splice(index,1);
    }
};
const save=async()=>{
    if(busy.value)return;busy.value=true;emit('busy',true);error.value='';
    // --------- новый код chat: исключаем служебную точность без изменения формы и объёма
    try{
        if(form.materials.some(usage=>!availableMaterials.value.some(material=>material.ID===usage.material_id))){
            error.value='Выберите материал текущего цеха в каждой строке.';return;
        } // новый код chat: проверка обязательного выбора
        const {quantity_precision,...payload}=form;
        const {data}=await api.patch(`/agreements/${props.agreementId}/work-orders/tasks/${task.ID}`,{version,task:payload});
        emit('saved',data);
    }
    // --------- конец нового кода chat
    catch(e){error.value=workError(e);}finally{busy.value=false;emit('busy',false);}
};
</script>
<style scoped>
.editor-title {display:flex;align-items:center;gap:8px;margin:0;font-size:14px;font-weight:600}
.editor-title i {color:var(--bs-primary)}
.form-label {margin-bottom:5px}
.task-editor :is(.form-control,.form-select) {font-weight:400;min-height:34px}
.task-editor textarea {min-height:64px;resize:vertical}
.material-row {display:grid;grid-template-columns:minmax(0,1fr) clamp(76px,16%,120px) auto;gap:8px;align-items:start}
@media(max-width:575px){
    .material-row {grid-template-columns:1fr auto}
    .material-row > :first-child {grid-column:1/-1}
    .task-editor .row {--bs-gutter-x:8px}
}
</style>
<!-- --------- конец нового кода chat -->

