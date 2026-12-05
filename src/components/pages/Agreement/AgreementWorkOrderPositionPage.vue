<!-- --------- новый код chat: работы и расход материалов по позициям месячной книги -->
<template>
    <div class="position-page">
        <header class="d-flex flex-wrap align-items-center gap-2 mb-3">
            <h2 class="fs-5 mb-0">Ведомости объёмов</h2> <!-- новый код chat -->
            <span v-if="book" class="ms-auto">{{ monthLabel }}</span>
            <button v-if="book" type="button" class="btn btn-outline-primary btn-sm" :disabled="statementExporting||loading" @click="exportStatement(true)">Скачать архив ведомостей</button> <!-- новый код chat -->
            <button v-if="book" type="button" class="btn btn-outline-primary btn-sm" :disabled="statementExporting||loading||!canExportStatement" @click="exportStatement">{{ statementExporting?'Выгрузка…':String(positionID).startsWith('block:')?'Выгрузить работы без позиции в шаблон':'Выгрузить выбранную позицию в шаблон' }}</button> <!-- новый код chat -->
            <button v-if="book" type="button" class="btn btn-outline-success btn-sm" :disabled="exporting||loading" @click="openExcelDialog">Выгрузить все позиции в Excel</button>
        </header>
        <div v-if="error" class="alert alert-danger" role="alert">{{ error }} <button class="btn btn-link btn-sm" @click="load">Повторить</button></div>
        <div v-if="loading" class="p-3 text-secondary">Загрузка…</div>
        <template v-else-if="book">
            <!-- новый код chat: период просмотра внутри месяца книги -->
            <div class="d-flex align-items-center flex-wrap gap-2 my-3 small">
                <strong>Период работ</strong>
                <label class="d-flex align-items-center gap-1">С <input v-model="dateFrom" type="date" class="form-control form-control-sm" :min="monthStart" :max="dateTo || monthEnd"></label>
                <label class="d-flex align-items-center gap-1">По <input v-model="dateTo" type="date" class="form-control form-control-sm" :min="dateFrom || monthStart" :max="monthEnd"></label>
                <button class="btn btn-outline-secondary btn-sm" :disabled="!dateFrom && !dateTo" @click="resetDates">Весь месяц</button>
                <span v-if="invalidDates" class="text-danger" role="alert">Укажите даты в пределах месяца книги: начало должно быть не позже окончания.</span>
            </div>
            <nav v-if="positions.length" class="position-pagination my-3" aria-label="Позиции книги по блокам">
                <div v-for="group in positionGroups" :key="group.id" class="mb-2">
                    <div class="fw-semibold mb-1">{{ group.name }} <span class="text-secondary fw-normal">· {{ group.shop }}</span></div>
                    <div class="d-flex flex-wrap gap-1">
                        <button v-for="position in group.positions" :key="position.ID" type="button" class="btn btn-sm" :class="positionID===position.ID?'btn-primary':'btn-outline-success'" :aria-pressed="positionID===position.ID" :title="position.name" @click="positionID=position.ID">{{ position.number }}</button>
                    </div>
                </div>
                <!-- новый код chat: отдельная кнопка цеха для работ без блока и позиции -->
                <div v-if="workshopPositions.length" class="d-flex flex-wrap gap-1" role="group" aria-label="Работы без блока по цехам">
                    <button v-for="shop in workshopPositions" :key="shop.ID" type="button" class="btn btn-sm" :class="positionID===shop.ID?'btn-primary':'btn-outline-success'" :aria-pressed="positionID===shop.ID" @click="positionID=shop.ID">{{ shop.name }}</button>
                </div>
            </nav>
            <p v-if="!positionID" class="border rounded-3 bg-white p-3">За выбранный период работ нет.</p>
            <template v-else>
                <div class="d-flex flex-wrap gap-3 border rounded-3 bg-white p-3 mb-3">
                    <strong>{{ selectionTitle }}</strong> <!-- новый код chat -->
                    <span class="ms-auto">Работ: <strong>{{ groupedRows.length }}</strong> · Записей: {{ rows.length }}</span>
                    <span>Всего человеко-часов: <strong :class="{'text-danger':groupedRows.some(group=>!group.accounted && group.missingHours)}">{{ quantityDisplay(totalHours,2) }}</strong></span> <!-- новый код chat -->
                </div>
                <div class="border rounded-3 overflow-hidden bg-white mb-3">
                    <div class="table-responsive"><table class="table table-sm align-middle mb-0">
                        <!-- новый код chat: суммарные работы и материалы в одной строке -->
                        <thead class="table-light"><tr><th class="text-center">№</th><th>Наименование работы</th><th class="text-center">Кол-во записей</th><th class="text-end">Объём</th><th>Ед.</th><th class="text-end">Чел.-ч</th><th>Материалы</th></tr></thead>
                        <tbody><tr v-for="(group,index) in groupedRows" :key="group.key" :class="{'accounted-row':group.accounted}"> <!-- новый код chat -->
                            <td class="text-center">{{ index+1 }}</td><td class="work-name"><button type="button" class="work-link" @click="selectedGroup=group">{{ group.name }}</button></td><td class="text-center">{{ group.rows.length }}</td>
                            <td class="text-end" :class="{'text-danger':group.missingQuantity}" :title="group.missingQuantity?'Есть незаполненные объёмы, приняты за 0':''">{{ quantityDisplay(group.quantity,3) }}</td><td>{{ unitName(group.unitID) }}</td>
                            <td class="text-end" :class="{'text-danger':group.missingHours}" :title="group.missingHours?'Есть незаполненные часы, приняты за 0':''">{{ quantityDisplay(group.hours,2) }}</td>
                            <td class="materials-cell"><div v-for="item in group.materials" :key="item.id">{{ materialName(item.id) }} — <strong>{{ quantityDisplay(item.quantity) }} {{ materialUnit(item.id) }}</strong></div><span v-if="!group.materials.length">—</span></td>
                        </tr><tr v-if="!rows.length"><td colspan="7" class="text-center text-secondary py-4">За выбранный период нет работ по этой позиции.</td></tr></tbody>
                    </table></div>
                </div>
                <section class="border rounded-3 overflow-hidden bg-white">
                    <h3 class="fs-6 p-3 mb-0 border-bottom">Итого использовано материалов</h3>
                    <div v-if="materialTotals.length" class="table-responsive"><table class="table table-sm mb-0"><thead class="table-light"><tr><th>Материал</th><th class="text-end">Количество</th><th>Ед.</th></tr></thead><tbody><tr v-for="item in materialTotals" :key="item.id"><td>{{ materialName(item.id) }}</td><td class="text-end">{{ quantityDisplay(item.quantity) }}</td><td>{{ materialUnit(item.id) }}</td></tr></tbody></table></div>
                    <p v-else class="text-secondary p-3 mb-0">Материалы не указаны.</p>
                </section>
            </template>
        </template>
        <!-- новый код chat: режимы выгрузки всех позиций -->
        <WorkOrderDialog v-if="excelDialog && book" compact icon="bi-file-earmark-spreadsheet"
            title="Выгрузка работ по позициям" :subtitle="monthLabel" :busy="exporting" @close="excelDialog=false">
            <form id="position-export-form" class="position-export" @submit.prevent="exportExcel">
                <fieldset :disabled="exporting">
                    <legend class="export-label">Режим выгрузки</legend>
                    <div class="export-modes">
                        <input id="export-month" v-model="exportMode" class="btn-check" name="position-export-mode" type="radio" value="month">
                        <label for="export-month">Весь месяц</label>
                        <input id="export-periods" v-model="exportMode" class="btn-check" name="position-export-mode" type="radio" value="periods">
                        <label for="export-periods">Сравнить два периода</label>
                    </div>
                </fieldset>
                <template v-if="exportMode==='periods'">
                    <!-- новый код chat: фиксируем края месяца и связываем внутренние даты -->
                    <fieldset :disabled="exporting" class="export-period">
                        <legend class="export-label">Период 1</legend>
                        <div class="row g-2">
                            <label class="col-12 col-sm-6">С даты<input :value="monthStart" type="date" disabled class="form-control form-control-sm mt-1"></label>
                            <label class="col-12 col-sm-6">По дату включительно<input v-model="firstPeriodEnd" type="date" required :min="monthStart" :max="shiftDate(monthEnd,-1)" class="form-control form-control-sm mt-1"></label>
                        </div>
                    </fieldset>
                    <fieldset :disabled="exporting" class="export-period">
                        <legend class="export-label">Период 2</legend>
                        <div class="row g-2">
                            <label class="col-12 col-sm-6">С даты<input v-model="secondPeriodStart" type="date" required :min="shiftDate(monthStart,1)" :max="monthEnd" class="form-control form-control-sm mt-1"></label>
                            <label class="col-12 col-sm-6">По дату включительно<input :value="monthEnd" type="date" disabled class="form-control form-control-sm mt-1"></label>
                        </div>
                    </fieldset>
                </template>
                <div v-if="periodError || excelError" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ periodError || excelError }}</div>
            </form>
            <template #footer>
                <button type="button" class="btn btn-outline-secondary btn-sm" :disabled="exporting" @click="excelDialog=false">Отмена</button>
                <button type="submit" form="position-export-form" class="btn btn-primary btn-sm" :disabled="exporting || !!periodError">
                    <span v-if="exporting" class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
                    <i v-else class="bi bi-download me-1" aria-hidden="true"></i>{{ exporting ? 'Выгрузка…' : 'Скачать Excel' }}
                </button>
            </template>
        </WorkOrderDialog>
        <!-- новый код chat: расшифровка суммы с исходными датами и сменами -->
        <WorkOrderDialog v-if="selectedGroup" title="Исходные записи работы" :busy="taskBusy" @close="closeTaskDialog">
            <div v-if="taskError" class="alert alert-danger py-2">{{ taskError }}</div> <!-- новый код chat -->
            <h3 class="fs-6">{{ selectedGroup.name }}</h3>
            <!-- новый код chat: редактор над исходными записями и контекст выбранной строки -->
            <section v-if="editingRow" ref="editPanel" tabindex="-1" class="work-edit-panel mb-3">
                <header class="rounded-top px-3 py-2 bg-primary-subtle"><strong>{{ editingRow.task.name }}</strong>
                    <div class="small">{{ dateLabel(editingRow.date) }} · Смена {{ editingRow.shift.number }} · {{ selectionTitle }}</div>
                </header>
                <WorkOrderTaskEditComponent :key="editingRow.task.ID" :agreement-id="route.params.id" :row="editingRow" :refs="refs" :materials="materials" @busy="taskBusy=$event" @cancel="editingRow=null" @saved="taskSaved(editingRow,$event)" />
            </section>
            <!-- новый код chat: поля применяются только к записям открытой группы -->
            <template v-if="!groupEdit && !distributing && !materialForm && selectedGroup.rows.length > 1">
                <button type="button" class="btn btn-outline-primary btn-sm mb-2 me-2" :disabled="taskBusy || !!editingRow" @click="startGroupEdit">Изменить всю группу ({{ selectedGroup.rows.length }})</button>
                <button type="button" class="btn btn-outline-primary btn-sm mb-2" :disabled="taskBusy || !!editingRow" @click="distributing=true;taskError=''">Распределить итог</button>
                <button type="button" class="btn btn-outline-primary btn-sm mb-2 ms-2" :disabled="taskBusy || !!editingRow" @click="materialForm={id:0,total:''};taskError=''">Распределить материал</button>
                <button type="button" class="btn btn-outline-secondary btn-sm mb-2 ms-2" :disabled="taskBusy || !!editingRow" @click="markGroup">Вся группа не учтена</button>
            </template>
            <form v-if="materialForm" class="border rounded-3 bg-light p-3 mb-2" @submit.prevent="applyMaterial">
                <fieldset :disabled="taskBusy" class="border-0 p-0">
                    <!-- новый код chat: те же поля выбора и количества, что в форме отдельной работы -->
                    <h3 class="fs-6">Распределить материал</h3>
                    <div class="d-flex align-items-start gap-2 mb-2">
                        <WorkOrderMaterialSelect v-model="materialForm.id" class="flex-grow-1" :materials="distributionStock" :unit-name="unitName" aria-label="Материал цеха" />
                        <QuantityInputComponent v-model="materialForm.total" :precision="3" required class="form-control form-control-sm material-quantity" placeholder="Общий расход" aria-label="Общий расход материала" />
                    </div>
                    <div v-if="materialPlan.error" class="text-danger my-2">{{ materialPlan.error }}</div>
                    <template v-if="materialPlan.rows.length">
                        <table class="table table-sm mt-2"><thead><tr><th>Дата</th><th>Смена</th><th>Объём работ</th><th>Было</th><th>Станет</th></tr></thead><tbody><tr v-for="r in materialPlan.rows" :key="r.id"><td>{{ dateLabel(r.date) }}</td><td>{{ r.shift }}</td><td>{{ quantityDisplay(r.quantity) }}</td><td>{{ quantityDisplay(r.oldMaterial) }}</td><td>{{ quantityDisplay(r.material) }}</td></tr></tbody></table>
                        <p>{{ materialPlan.delta < 0 ? 'Вернётся на склад' : 'Дополнительно со склада' }}: {{ quantityDisplay(Math.abs(materialPlan.delta)) }} {{ materialUnit(materialForm.id) }}</p>
                    </template>
                    <button class="btn btn-primary btn-sm me-2" :disabled="materialPlan.error || !materialPlan.rows.some(r=>r.material!==r.oldMaterial)">Применить</button><button type="button" class="btn btn-outline-secondary btn-sm" @click="materialForm=null">Отмена</button>
                </fieldset>
            </form>
            <!-- новый код chat: расчёт итогов только по строкам открытой группы -->
            <WorkGroupDistribution v-if="distributing" :rows="selectedGroup.rows" :busy="taskBusy" @cancel="distributing=false" @apply="saveDistribution"/>
            <form v-if="groupEdit" class="border rounded-3 bg-light p-2 mb-2" @submit.prevent="saveGroup">
                <fieldset :disabled="taskBusy" class="row g-2 align-items-end">
                    <label class="col-md-6">Наименование работы<input v-model="groupEdit.name" required class="form-control form-control-sm"></label>
                    <label class="col-md-3">Единица измерения<select v-model="groupEdit.unitID" class="form-select form-select-sm"><option :value="0">Без единицы</option><option v-for="unit in refs.units" :key="unit.ID" :value="unit.ID">{{ unit.name }}</option></select></label>
                    <!-- новый код chat: блок и позиция для всех исходных записей -->
                    <label class="col-md-4">Блок<select v-model="groupEdit.blockID" class="form-select form-select-sm" @change="groupEdit.positionID=0"><option :value="0">Без блока</option><option v-for="block in groupBlocks" :key="block.ID" :value="block.ID">{{ block.name }}</option></select></label>
                    <label class="col-md-5">Позиция<select v-model="groupEdit.positionID" class="form-select form-select-sm" @change="setGroupPosition"><option :value="0">Без позиции</option><option v-for="position in groupPositions" :key="position.ID" :value="position.ID">{{ position.number }} · {{ position.name }}</option></select></label>
                    <div class="col-auto d-flex gap-1"><button class="btn btn-primary btn-sm" :disabled="!groupChanged">Сохранить ({{ selectedGroup.rows.length }})</button><button type="button" class="btn btn-outline-secondary btn-sm" @click="groupEdit=null">Отмена</button></div>
                </fieldset>
            </form>
            <p class="text-secondary">Записей: {{ selectedGroup.rows.length }} · {{ selectionTitle }} · {{ monthLabel }}</p> <!-- новый код chat -->
            <div class="table-responsive" :inert="!!groupEdit || distributing || !!materialForm"><table class="table table-sm align-middle mb-0">
                <thead><tr><th>Дата</th><th>Смена</th><th>Работа</th><th class="text-end">Объём</th><th>Ед.</th><th class="text-end">Чел.-ч</th><th>Материалы</th><th>Действия</th></tr></thead>
                <!-- новый код chat: ссылка открывает исходную книгу на дате выбранной работы -->
                <!-- новый код chat: SVG-действия с подсказками и доступными названиями -->
                <!-- новый код chat: действия расположены в одну строку -->
                <tbody><tr v-for="row in selectedGroup.rows" :key="row.task.ID" :class="{'table-primary':editingRow?.task.ID===row.task.ID}"><td class="text-nowrap">{{ dateLabel(row.date) }}</td><td>{{ row.shift.number }}</td><td><RouterLink :to="{name:'agreement-work-orders',params:{id:route.params.id},query:{book:route.params.bookId,date:row.date,task:row.task.ID}}" title="Открыть день в книге наряд-заданий">{{ row.task.name }}</RouterLink></td><td class="text-end" :class="{'text-danger':!workQuantity(row.task)}">{{ workQuantity(row.task)?quantityDisplay(workQuantity(row.task),3):'—' }}</td><td>{{ unitName(row.task.unit_id) }}</td><td class="text-end" :class="{'text-danger':hoursMissing(row.task)}">{{ hoursMissing(row.task)?'—':quantityDisplay(row.task.hours_hundredths,2) }}</td><td><div v-for="usage in row.task.materials" :key="usage.ID">{{ materialName(usage.material_id) }} — {{ quantityDisplay(usage.quantity_thousandths) }} {{ materialUnit(usage.material_id) }}</div><span v-if="!row.task.materials?.length">—</span></td><td><div class="d-flex align-items-center gap-2 flex-nowrap"><label class="d-flex gap-1 align-items-center text-nowrap m-0" title="Не учтён"><input type="checkbox" class="form-check-input m-0" aria-label="Не учтён" :checked="row.task.accounted" :disabled="taskBusy||!!editingRow" @change="toggleAccounted(row,$event)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/></svg></label><button type="button" class="task-action flex-shrink-0" title="Изменить работу" aria-label="Изменить работу" :disabled="taskBusy||!!editingRow" @click="editingRow=row;taskError=''"><i class="bi bi-pencil" aria-hidden="true"></i></button></div></td></tr></tbody>
                <!-- новый код chat: итог объёма хранится в тысячных, как и значения отдельных строк -->
                <tfoot><tr><th colspan="3">Итого</th><th class="text-end" :class="{'text-danger':selectedGroup.missingQuantity}">{{ quantityDisplay(selectedGroup.quantity,3) }}</th><td>{{ unitName(selectedGroup.unitID) }}</td><th class="text-end" :class="{'text-danger':selectedGroup.missingHours}">{{ quantityDisplay(selectedGroup.hours,2) }}</th><td colspan="2"></td></tr></tfoot>
            </table></div>
            <!-- новый код chat: удаление списания материала из работ группы -->
            <section v-if="selectedGroup.materials.length && !groupEdit && !distributing && !materialForm && !editingRow" class="border rounded-3 p-2 mt-3">
                <h3 class="small fw-bold mb-1">Материалы группы</h3>
                <div v-for="item in selectedGroup.materials" :key="item.id" class="d-flex align-items-center gap-2 py-1">
                    <span class="me-auto">{{ materialName(item.id) }}</span>
                    <strong class="text-nowrap">{{ quantityDisplay(item.quantity) }} {{ materialUnit(item.id) }}</strong>
                    <button type="button" class="btn btn-sm btn-outline-danger" :disabled="taskBusy" :aria-label="'Удалить материал ' + materialName(item.id)" @click="removeGroupMaterial(item)">Удалить</button>
                </div>
            </section>
            <!-- новый код chat: целевой расход материала для текущей группы -->
            <p v-if="selectedGroup.missingQuantity||selectedGroup.missingHours" class="text-danger mt-2 mb-0">Незаполненные значения приняты за 0. Итоги с пропусками выделены красным.</p>
        </WorkOrderDialog>
    </div>
</template>
<script setup>
// --------- новый код chat: только чтение сохранённой книги, без отдельного хранения итогов
import { ref, computed, watch, onBeforeUnmount } from 'vue';
import { useRoute } from 'vue-router';
import api from '../../../api';
import WorkOrderTaskEditComponent from './WorkOrderTaskEditComponent.vue'; // новый код chat
import WorkOrderDialog from './WorkOrderDialog.vue'; // новый код chat
import WorkGroupDistribution from './WorkGroupDistribution.vue'; // новый код chat
import WorkOrderMaterialSelect from './WorkOrderMaterialSelect.vue'; // новый код chat
import QuantityInputComponent from '../../QuantityInputComponent.vue';
import {materialPreview} from './workGroupDistribution.js'; // новый код chat
import { emptyWorkReferences, quantityDisplay, workError ,workQuantity} from './workOrderHelpers'; // новый код chat: объёмы до тысячных
const route=useRoute();
const book=ref(null),refs=ref(emptyWorkReferences()),materials=ref([]),loading=ref(false),error=ref('');
const positionID=ref(0); // новый код chat: выбор только через кнопки позиций
const selectedGroup=ref(null); // новый код chat
// --------- новый код chat: применяем только изменённые поля, версии общие для работ одной смены
const groupEdit=ref(null);
// новый код chat: без выбранного блока доступны все позиции цеха.
const groupBlocks=computed(()=>refs.value.blocks.filter(block=>selectedGroup.value?.rows.every(row=>row.shift.workshop_id===block.workshop_id)));
const groupPositions=computed(()=>refs.value.positions.filter(position=>groupBlocks.value.some(block=>block.ID===position.block_id) && (!groupEdit.value?.blockID || position.block_id===groupEdit.value.blockID)));
function setGroupPosition(){
    const position=refs.value.positions.find(item=>item.ID===groupEdit.value.positionID);
    if(position)groupEdit.value.blockID=position.block_id;
}
const locationChanged=computed(()=>groupEdit.value && (groupEdit.value.blockID!==groupEdit.value.originalBlock || groupEdit.value.positionID!==groupEdit.value.originalPosition));
const groupChanged=computed(()=>groupEdit.value && groupEdit.value.name.trim() && (locationChanged.value || groupEdit.value.name!==selectedGroup.value?.name || groupEdit.value.unitID!==(selectedGroup.value?.unitID||0)));
function startGroupEdit(){
    taskError.value='';
    const task=selectedGroup.value.rows[0].task;
    const positionID=task.position_id||0;
    const blockID=refs.value.positions.find(position=>position.ID===positionID)?.block_id||task.block_id||0;
    groupEdit.value={name:selectedGroup.value.name,unitID:selectedGroup.value.unitID||0,blockID,positionID,originalBlock:blockID,originalPosition:positionID};
}
async function saveGroup(){
    if(taskBusy.value || !groupChanged.value)return;
    const group=selectedGroup.value, changes={};
    if(groupEdit.value.name!==group.name)changes.name=groupEdit.value.name.trim();
    if(groupEdit.value.unitID!==(group.unitID||0))changes.unit_id=groupEdit.value.unitID;
    const rows=group.rows.map(({task,shift})=>({id:task.ID,shift_id:shift.ID,version:shift.version}));
    taskBusy.value=true;taskError.value='';
    try {
        const payload={rows,...changes};
        if(locationChanged.value){
            payload.location={block_id:groupEdit.value.blockID,position_id:groupEdit.value.positionID};
            Object.assign(changes,payload.location);
        }
        await api.patch(`/agreements/${route.params.id}/work-orders/books/${route.params.bookId}/task-group`,payload);
        if(selectedGroup.value!==group)return;
        const shifts=new Set();
        for(const {task,shift} of group.rows){Object.assign(task,changes);shifts.add(shift);}
        for(const shift of shifts)shift.version++;
        if(payload.location)positionID.value=taskSelection(group.rows[0].task,group.rows[0].shift);
        groupEdit.value=null;
        selectedGroup.value=groupedRows.value.find(item=>item.rows.some(row=>row.task.ID===rows[0].id))||null;
    }catch(e){taskError.value=workError(e);}finally{taskBusy.value=false;}
}
const distributing=ref(false);
async function saveDistribution(plan){
    if(taskBusy.value)return;
    const group=selectedGroup.value;
    const rows=group.rows.map(({task,shift},i)=>{
        const r=plan[i], patch={id:task.ID,shift_id:shift.ID,version:shift.version};
        if((r.quantity||null)!==r.oldQuantity)patch.quantity_thousandths=r.quantity;
        if(r.hours!==r.oldHours)patch.hours_hundredths=r.hours;
        return patch;
    });
    taskBusy.value=true;taskError.value='';
    try {
        await api.patch(`/agreements/${route.params.id}/work-orders/books/${route.params.bookId}/task-group`,{rows});
        if(selectedGroup.value!==group)return;
        const shifts=new Set();
        group.rows.forEach(({task,shift},i)=>{
            const patch=rows[i];
            if(patch.quantity_thousandths!=null){
                task.quantity_thousandths=patch.quantity_thousandths;
                task.quantity_hundredths=Math.trunc(patch.quantity_thousandths/10);
            }
            if(patch.hours_hundredths!=null){task.hours_hundredths=patch.hours_hundredths;task.hours_not_specified=false;}
            shifts.add(shift);
        });
        for(const shift of shifts)shift.version++;
        distributing.value=false;
        selectedGroup.value=groupedRows.value.find(item=>item.key===group.key)||null;
    }catch(e){taskError.value=workError(e);}finally{taskBusy.value=false;}
}
const materialForm=ref(null);
const groupStock=computed(()=>materials.value.filter(m=>selectedGroup.value?.rows.every(r=>r.shift.workshop_id===m.workshop_id)));
// новый код chat: к остатку добавляем уже списанное на выбранные работы.
const distributionStock=computed(()=>{
    const assigned=new Map();
    for(const row of selectedGroup.value?.rows||[]){
        for(const usage of row.task.materials||[]){
            assigned.set(usage.material_id,(assigned.get(usage.material_id)||0)+usage.quantity_thousandths);
        }
    }
    return groupStock.value.map(m=>({...m,available:m.balance+(assigned.get(m.ID)||0)}));
});
const materialPlan=computed(()=>{
    const form=materialForm.value;
    if(!form?.id || !form.total.trim())return {rows:[]};
    try {
        const rows=materialPreview(selectedGroup.value.rows,form.id,form.total);
        const delta=rows.reduce((s,r)=>s+r.material-r.oldMaterial,0);
        const stock=groupStock.value.find(m=>m.ID===form.id);
        return {rows,delta,error:!stock || delta>stock.balance?'На складе недостаточно материала':''};
    }catch(e){return {rows:[],error:e.message};}
});
function markGroup(){
    if(confirm('Отметить все записи группы как «Не учтена»?'))saveGroupUsage({accounted:true});
}
// новый код chat: обнуление расхода выбранного материала во всех строках группы
function removeGroupMaterial(item){
    if(taskBusy.value)return;
    const amount=quantityDisplay(item.quantity)+' '+materialUnit(item.id);
    if(confirm('Удалить «'+materialName(item.id)+'» из работ этой группы? На склад вернётся '+amount+'.')){
        saveGroupUsage({material_id:item.id},materialPreview(selectedGroup.value.rows,item.id,'0'));
    }
}
function applyMaterial(){
    if(!materialPlan.value.error && materialPlan.value.rows.length)saveGroupUsage({material_id:materialForm.value.id},materialPlan.value.rows);
}
async function saveGroupUsage(fields,plan=[]){
    if(taskBusy.value)return;
    const group=selectedGroup.value;
    const rows=group.rows.map(({task,shift},i)=>{
        const row={id:task.ID,shift_id:shift.ID,version:shift.version};
        if(plan[i] && plan[i].oldMaterial!==plan[i].material)row.material_quantity=plan[i].material;
        return row;
    });
    taskBusy.value=true;taskError.value='';
    try{
        await api.patch(`/agreements/${route.params.id}/work-orders/books/${route.params.bookId}/task-group`,{...fields,rows});
        if(selectedGroup.value!==group)return;
        const shifts=new Set();
        const stock=materials.value.find(m=>m.ID===fields.material_id);
        group.rows.forEach(({task,shift},i)=>{
            shifts.add(shift);
            if(fields.accounted)task.accounted=true;
            if(rows[i].material_quantity!=null){
                task.materials=(task.materials||[]).filter(m=>m.material_id!==stock.ID);
                if(plan[i].material)task.materials.push({material_id:stock.ID,quantity_thousandths:plan[i].material});
                stock.balance+=plan[i].oldMaterial-plan[i].material;
            }
        });
        for(const shift of shifts)shift.version++;
        // новый код chat: после распределения возвращаемся к обновлённой группе.
        materialForm.value=null;
        selectedGroup.value=fields.accounted ? null : groupedRows.value.find(item=>item.key===group.key);
    }catch(e){taskError.value=workError(e);}finally{taskBusy.value=false;}
}
watch(selectedGroup,()=>{groupEdit.value=null;distributing.value=false;materialForm.value=null;});
// --------- конец нового кода chat
// --------- новый код chat: адресное сохранение без перезагрузки смены
const editingRow=ref(null),taskBusy=ref(false),taskError=ref('');
const editPanel=ref(null);
watch(editingRow,row=>{
    if(row){editPanel.value?.focus({preventScroll:true});editPanel.value?.scrollIntoView({block:'start'});}
},{flush:'post'});
const closeTaskDialog=()=>{if(taskBusy.value)return;if(editingRow.value&&!confirm('Закрыть окно без сохранения изменений работы?'))return;editingRow.value=null;taskError.value='';selectedGroup.value=null;};
const taskSaved=(row,data)=>{
    for(const usage of row.task.materials||[]){const material=materials.value.find(m=>m.ID===usage.material_id);if(material)material.balance+=usage.quantity_thousandths;}
    for(const usage of data.task.materials||[]){const material=materials.value.find(m=>m.ID===usage.material_id);if(material)material.balance-=usage.quantity_thousandths;}
    Object.assign(row.task,data.task);row.shift.version=data.version;
    editingRow.value=null;
    // После смены позиции окно закрывается, чтобы не показывать данные другого раздела.
    if(taskSelection(row.task,row.shift)!==positionID.value){selectedGroup.value=null;return;} // новый код chat
    selectedGroup.value=groupedRows.value.find(group=>group.rows.some(item=>item.task.ID===data.task.ID))||null;
};
const toggleAccounted=async(row,event)=>{
    const value=event.target.checked;event.target.checked=!!row.task.accounted;
    if(taskBusy.value)return;taskBusy.value=true;taskError.value='';
    try{const {data}=await api.patch(`/agreements/${route.params.id}/work-orders/tasks/${row.task.ID}`,{version:row.shift.version,accounted:value});taskSaved(row,data);}
    catch(e){taskError.value=workError(e);}finally{taskBusy.value=false;}
};
// --------- конец нового кода chat
// --------- новый код chat: выгрузка всей книги независимо от выбранных фильтров
const exporting=ref(false);
const excelDialog=ref(false), exportMode=ref('month'), excelError=ref('');
// --------- новый код chat: одна общая граница для двух частей месяца
const firstPeriodEnd=ref('');
function shiftDate(value, days) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
    const date=new Date(value+'T00:00:00Z');
    date.setUTCDate(date.getUTCDate()+days);
    return date.toISOString().slice(0,10);
}
const secondPeriodStart=computed({
    get:()=>shiftDate(firstPeriodEnd.value,1),
    set:value=>{ firstPeriodEnd.value=shiftDate(value,-1); }
});
function openExcelDialog(){
    exportMode.value='month';
    firstPeriodEnd.value=monthStart.value.slice(0,8)+'15';
    excelError.value='';
    excelDialog.value=true;
}
const periodError=computed(()=>{
    if(exportMode.value!=='periods')return '';
    if(!firstPeriodEnd.value)return 'Выберите конец первого периода или начало второго.';
    if(firstPeriodEnd.value<monthStart.value || firstPeriodEnd.value>=monthEnd.value)return 'В каждом периоде должен быть хотя бы один день выбранного месяца.';
    return '';
});
// --------- конец нового кода chat
// --------- новый код chat: ведомость выбранной позиции, виртуальные группы недоступны
const statementExporting=ref(false);
const canExportStatement=computed(()=>typeof positionID.value==='number'?positionID.value>0:/^block:[1-9]\d*$/.test(String(positionID.value))); // новый код chat
const exportStatement=async(all=false)=>{
    all=all===true; // новый код chat: событие клика одиночной кнопки не включает общую выгрузку
    if(statementExporting.value||!book.value||(!all&&!canExportStatement.value))return;
    const id=route.params.id,bookId=route.params.bookId,position=positionID.value;
    const block=String(position).startsWith('block:')?String(position).slice(6):''; // новый код chat
    const name=String(block?selectedPosition.value?.name||block:selectedPosition.value?.number||position).replace(/[\\/:*?"<>|]/g,'_');
    const period=`${String(book.value.month).padStart(2,'0')}_${book.value.year}`;
    statementExporting.value=true;error.value='';
    try{
        const path=all?`/agreements/${id}/work-orders/books/${bookId}/statements/all`:block?`/agreements/${id}/work-orders/books/${bookId}/blocks/${block}/statement`:`/agreements/${id}/work-orders/books/${bookId}/positions/${position}/statement`; // новый код chat
        const {data}=await api.get(path,{responseType:'blob'});
        const url=URL.createObjectURL(data),link=document.createElement('a');link.href=url;link.download=all?`Ведомости_все_позиции_${period}.zip`:`Ведомость_поз_${name}_${period}.xlsx`; // новый код chat
        document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(e){if(String(route.params.id)===String(id)&&String(route.params.bookId)===String(bookId))error.value=e.response?.data instanceof Blob?await e.response.data.text():workError(e);}
    finally{statementExporting.value=false;}
};
// --------- конец нового кода chat
const exportExcel=async()=>{
    if(exporting.value||!book.value||periodError.value)return;
    const id=route.params.id,bookId=route.params.bookId,month=book.value.month,year=book.value.year;
    const compare=exportMode.value==='periods';
    const params=compare?{from1:monthStart.value,to1:firstPeriodEnd.value,from2:secondPeriodStart.value,to2:monthEnd.value}:{};
    exporting.value=true;excelError.value='';
    try{
        const response=await api.get(`/agreements/${id}/work-orders/books/${bookId}/positions/excel`,{responseType:'blob',params});
        if(id!==route.params.id || bookId!==route.params.bookId)return;
        const url=URL.createObjectURL(response.data),link=document.createElement('a');
        link.href=url;link.download=compare?`Работы_по_позициям_${params.from1}_${params.to1}__${params.from2}_${params.to2}.xlsx`:`Работы_по_позициям_${String(month).padStart(2,'0')}_${year}.xlsx`;
        document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
        excelDialog.value=false;
    }catch(e){if(id===route.params.id && bookId===route.params.bookId)excelError.value=e.response?.data instanceof Blob?await e.response.data.text():workError(e);}
    finally{exporting.value=false;}
};
// --------- конец нового кода chat
let version=0;
const monthLabel=computed(()=>book.value?new Date(book.value.year,book.value.month-1,1).toLocaleDateString('ru-RU',{month:'long',year:'numeric'}):'');
// --------- новый код chat: естественная сортировка блоков и номеров позиций
const positionGroups=computed(()=>refs.value.blocks.map(block=>({
    id:block.ID,name:block.name,shop:refs.value.workshops.find(shop=>shop.ID===block.workshop_id)?.name||'Цех',
    // новый код chat: «Нет» принадлежит конкретному блоку, включая блоки без позиций
    positions:[...refs.value.positions.filter(position=>position.block_id===block.ID).sort((a,b)=>a.number.localeCompare(b.number,'ru',{numeric:true})),{ID:`block:${block.ID}`,number:'Нет',name:`Без позиции · ${block.name}`,block_id:block.ID}]
        .filter(position=>usedPositions.value.has(position.ID)) // новый код chat: только позиции с работами за период
})).filter(group=>group.positions.length).sort((a,b)=>a.name.localeCompare(b.name,'ru',{numeric:true})||a.shop.localeCompare(b.shop,'ru',{numeric:true})||a.id-b.id));
// новый код chat: учитываем цех смены, даже если у работы нет ни блока, ни позиции.
const workshopPositions=computed(()=>{
    const shops=new Map(refs.value.workshops.map(shop=>[`shop:${shop.ID}`,shop.name]));
    const options=[];
    for(const key of usedPositions.value){
        if(typeof key!=='string' || !key.startsWith('shop:'))continue;
        const id=Number(key.slice(5));
        options.push({ID:key,name:shops.get(key)||(id?`Цех ${id}`:'Цех не указан')});
    }
    return options.sort((a,b)=>a.name.localeCompare(b.name,'ru',{numeric:true}));
});
const positions=computed(()=>[...positionGroups.value.flatMap(group=>group.positions),...workshopPositions.value]);
// --------- конец нового кода chat
const selectedPosition=computed(()=>positions.value.find(position=>position.ID===positionID.value));
// --------- новый код chat: классификация без смешивания блоков и обычных позиций
const taskSelection=(task,shift)=>task.position_id || (task.block_id?`block:${task.block_id}`:`shop:${shift.workshop_id||0}`);
const selectionTitle=computed(()=>{
    if(String(positionID.value).startsWith('shop:'))return selectedPosition.value?.name||''; // новый код chat
    if(String(positionID.value).startsWith('block:')){
        const group=positionGroups.value.find(group=>`block:${group.id}`===positionID.value);
        return `Без позиции · ${group?.name||'Блок'} · ${group?.shop||'Цех'}`;
    }
    return `Позиция ${selectedPosition.value?.number||''} · ${selectedPosition.value?.name||''}`;
});
// --------- конец нового кода chat
// новый код chat: отмечаем позиции с работами и открываем первую доступную позицию
const dateFrom=ref(''), dateTo=ref('');
const resetDates=()=>{ dateFrom.value=''; dateTo.value=''; };
const monthStart=computed(()=>book.value ? `${book.value.year}-${String(book.value.month).padStart(2,'0')}-01` : '');
const monthEnd=computed(()=>book.value ? monthStart.value.slice(0,8)+new Date(book.value.year,book.value.month,0).getDate() : '');
const invalidDates=computed(()=>[dateFrom.value,dateTo.value].some(d=>d && (d<monthStart.value || d>monthEnd.value)) || !!(dateFrom.value && dateTo.value && dateFrom.value>dateTo.value));
const periodShifts=computed(()=>{
    if(invalidDates.value)return [];
    const start=dateFrom.value || monthStart.value, end=dateTo.value || monthEnd.value;
    const days=new Set((book.value?.days||[]).filter(d=>d.date>=start && d.date<=end).map(d=>d.ID));
    return (book.value?.shifts||[]).filter(s=>days.has(s.day_id));
});
const usedPositions=computed(()=>new Set(periodShifts.value.flatMap(shift=>(shift.tasks||[]).map(task=>taskSelection(task,shift))))); // новый код chat
// --------- новый код chat: последняя позиция сохраняется отдельно для договора и книги
const positionStorageKey=()=>`work-order-position:${route.params.id}:${route.params.bookId}`;
watch([positions,positionID],()=>{
    if(loading.value||!book.value)return;
    if(!positions.value.some(position=>position.ID===positionID.value))positionID.value=positions.value[0]?.ID||0;
    try{
        if(positionID.value)localStorage.setItem(positionStorageKey(),String(positionID.value));
        else localStorage.removeItem(positionStorageKey());
    }catch{/* Недоступное хранилище не мешает переключению позиций. */}
});
// --------- конец нового кода chat
const unitName=id=>refs.value.units.find(unit=>unit.ID===id)?.name||'—';
// новый код chat: различаем одноимённые материалы двух владельцев.
const materialName=id=>{
    const material=materials.value.find(item=>item.ID===id);
    return material ? `${material.name} · ${material.is_contractor ? 'подрядчика' : 'заказчика'}` : `Материал № ${id}`;
};
const materialUnit=id=>unitName(materials.value.find(material=>material.ID===id)?.unit_id);
const dateLabel=date=>date?date.split('-').reverse().join('.'):'—';
const rows=computed(()=>{
    const days=new Map((book.value?.days||[]).map(day=>[day.ID,day.date]));
    return periodShifts.value.flatMap(shift=>(shift.tasks||[]).filter(task=>positionID.value&&taskSelection(task,shift)===positionID.value).map(task=>({task,shift,date:days.get(shift.day_id)||''}))).sort((a,b)=>a.date.localeCompare(b.date)||a.shift.number-b.shift.number||a.task.ID-b.task.ID); // новый код chat
});
// --------- новый код chat: суммы в целых сотых/тысячных, без сложения разных единиц
const hoursMissing=task=>task.hours_not_specified||task.hours_hundredths==null;
const sumMaterials=source=>{
    const totals=new Map();
    for(const row of source)for(const usage of row.task.materials||[])totals.set(usage.material_id,(totals.get(usage.material_id)||0)+usage.quantity_thousandths);
    return [...totals].map(([id,quantity])=>({id,quantity})).sort((a,b)=>materialName(a.id).localeCompare(materialName(b.id),'ru'));
};
const groupedRows=computed(()=>{
    const groups=new Map();
    for(const row of rows.value){
        const task=row.task,key=task.accounted?`accounted:${task.ID}`:JSON.stringify([task.name.trim().replace(/\s+/g,' ').toLocaleLowerCase('ru-RU'),task.unit_id||0]); // новый код chat: отмеченные записи никогда не объединяются
        if(!groups.has(key))groups.set(key,{key,accounted:!!task.accounted,name:task.name,unitID:task.unit_id,rows:[],quantity:0,hours:0,missingQuantity:false,missingHours:false});
        const group=groups.get(key);
        group.rows.push(row);
        group.quantity+=workQuantity(task)||0;
        group.hours+=hoursMissing(task)?0:task.hours_hundredths;
        group.missingQuantity||=!workQuantity(task);
        group.missingHours||=hoursMissing(task);
    }
    return [...groups.values()].map(group=>({...group,materials:sumMaterials(group.rows)})).sort((a,b)=>Number(a.accounted)-Number(b.accounted)||a.name.trim().localeCompare(b.name.trim(),'ru',{sensitivity:'base',numeric:true})); // новый код chat: работы по алфавиту, отмеченные остаются внизу
});
const totalHours=computed(()=>groupedRows.value.filter(group=>!group.accounted).reduce((sum,group)=>sum+group.hours,0)); // новый код chat
const materialTotals=computed(()=>sumMaterials(rows.value.filter(row=>!row.task.accounted))); // новый код chat: списания склада остаются неизменными
watch([positionID,book,dateFrom,dateTo],()=>{selectedGroup.value=null;});
// --------- конец нового кода chat
const load=async()=>{
    const current=++version,id=route.params.id,bookId=route.params.bookId;
    resetDates(); // новый код chat: новая книга открывается за весь месяц
    excelDialog.value=false;
    loading.value=true;error.value='';book.value=null;positionID.value=0; // новый код chat
    try{
        const [detail,references,stock]=await Promise.all([api.get(`/agreements/${id}/work-orders/books/${bookId}`),api.get(`/agreements/${id}/work-references`),api.get(`/agreements/${id}/warehouse`)]);
        if(current!==version)return;
        book.value=detail.data;refs.value=references.data;materials.value=stock.data;
        // новый код chat: восстанавливаем позицию после загрузки актуальных справочников
        let savedPosition=0;
        try{
            const saved=localStorage.getItem(positionStorageKey());
            // новый код chat: прежняя общая вкладка открывает первый доступный цех.
            const option=saved==='unassigned'?workshopPositions.value[0]:positions.value.find(position=>String(position.ID)===saved);
            savedPosition=option?.ID||0;
        }catch{/* Используем первую позицию. */}
        positionID.value=positions.value.some(position=>position.ID===savedPosition)?savedPosition:positions.value[0]?.ID||0;
    }catch(e){if(current===version)error.value=workError(e);}finally{if(current===version)loading.value=false;}
};
watch(()=>[route.params.id,route.params.bookId],load,{immediate:true});
onBeforeUnmount(()=>version++);
// --------- конец нового кода chat
</script>
<style scoped>
.work-edit-panel {border:1px solid #aac9f5;border-radius:.5rem;scroll-margin-top:.75rem;}
.work-edit-panel :deep(form) {margin-top:0!important;border:0!important;}
.material-quantity { max-width:110px; } /* новый код chat */
/* --------- новый код chat: переключатель режимов и поля периодов в стиле форм договора */
.export-label { float: none; width: auto; margin-bottom: 6px; font-size: 13px; font-weight: 600; }
.export-modes { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 3px; padding: 3px; border: 1px solid var(--bs-border-color); border-radius: 8px; background: var(--bs-tertiary-bg); }
.export-modes label { display: grid; place-items: center; padding: 5px 8px; border: 1px solid transparent; border-radius: 5px; line-height: 1.3; text-align: center; cursor: pointer; }
.export-modes .btn-check:checked + label { border-color: var(--bs-border-color); background: var(--bs-body-bg); color: var(--bs-primary); font-weight: 600; }
.export-modes .btn-check:focus-visible + label { outline: 2px solid var(--bs-primary); }
.export-period { margin-top: 14px; padding: 0 12px 12px; border: 1px solid var(--bs-border-color); border-radius: 8px; }
.export-period legend { padding: 0 4px; }
/* --------- конец нового кода chat */
/* новый код chat: кнопка изменения как в заданиях */
.task-action{display:inline-flex;align-items:center;justify-content:center;width:27px;height:27px;border:0;border-radius:5px;background:transparent;color:#000;}
.task-action:hover{background:var(--bs-secondary-bg);color:var(--bs-primary);}
.task-action:focus-visible{outline:2px solid var(--bs-primary);outline-offset:1px;}
.task-action:disabled{opacity:.45;cursor:default;}
.position-page{font-size:13px;color:#000;}
.position-page .btn,.position-page .form-select{font-size:13px;}
/* новый код chat: компактная пагинация без изменения остальных кнопок */
.position-pagination .btn{font-size:11px;padding:2px 6px;line-height:1.3;border-radius:4px;}
.position-pagination .gap-1{gap:3px!important;}
.form-label{font-weight:500;}
.table th,.table td{padding:8px 10px;}
.table th{font-weight:600;white-space:nowrap;}
.work-name{min-width:250px;white-space:pre-wrap;overflow-wrap:anywhere;}
/* новый код chat: название работы открывает расшифровку */
.work-link{border:0;background:none;padding:0;text-align:left;color:inherit;white-space:pre-wrap;font:inherit;cursor:pointer;}
.work-link:hover{text-decoration:underline;color:#0d6efd;}
.work-link:focus-visible{outline:2px solid #86b7fe;outline-offset:3px;}
.materials-cell{min-width:180px;font-size:12px;}
/* новый код chat: отмеченные работы показаны отдельно и исключены из общих итогов */
.accounted-row>td{background:#fce8e8;}
</style>
<!-- --------- конец нового кода chat -->
