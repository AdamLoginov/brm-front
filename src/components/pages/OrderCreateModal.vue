<template>
    <WorkOrderDialog class="purchase-dialog" :title="order ? 'Редактировать заказ № '+order.ID : 'Создать заказ'" :icon="order?'bi-pencil':'bi-cart-plus'" wide :busy="saving" @close="emit('close')">
        <template #icon><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" class="text-primary" aria-hidden="true"><path d="M2 3h3l3 13h12l2-10H6"/><circle cx="10" cy="20" r="1.3"/><circle cx="18" cy="20" r="1.3"/></svg></template>
        <div v-if="loading" class="text-secondary py-3" role="status">Загружаем поставщиков…</div>
        <div v-else-if="loadError" class="alert alert-danger mb-0" role="alert">
            {{ loadError }} <button class="btn btn-sm btn-outline-danger" @click="load">Повторить</button>
        </div>
        <form v-else id="create-order" class="order-form" @submit.prevent="submit">
            <fieldset :disabled="saving">
                <label class="form-check form-switch mb-3">
                    <input id="from-estimate" :checked="fromEstimate" type="checkbox" class="form-check-input" role="switch" disabled>
                    <span class="fw-semibold">Из сметы</span>
                    <small class="ms-2 text-body-tertiary">Отключено</small>
                </label>
                <section class="border rounded-3 p-3 mb-3" aria-labelledby="delivery-title">
                    <h3 id="delivery-title" class="fs-6 mb-2"><i class="bi bi-truck text-primary me-2" aria-hidden="true"></i>Доставка</h3>
                    <div class="row g-2 fw-semibold">
                        <div class="col-md-5">Поставщик
                            <MultiSelect class="mt-1 fw-normal" v-model="supplier" :options="supplierOptions" label-key="Name" search-key="Name" :multiple="false" :disabled="saving" portal plain-selection searchable placeholder="Выберите или введите поставщика" search-placeholder="Поиск или новое название">
                                <template #search-action="{query,select}">
                                    <button v-if="canAddSupplier(query)" type="button" class="btn btn-sm btn-link text-start text-break text-decoration-none w-100" @click.stop="chooseNewSupplier(query,select)">
                                        <i class="bi bi-plus-circle me-1"></i>Добавить «{{ cleanName(query) }}»
                                    </button>
                                </template>
                            </MultiSelect>
                            <small v-if="supplier[0]==='new'" class="text-secondary fw-normal">Поставщик будет создан вместе с заказом.</small>
                        </div>
                        <div class="col-md-4">
                            <span id="order-recipient-label">Получатель</span>
                            <MultiSelect class="mt-1 fw-normal employee-picker" aria-labelledby="order-recipient-label"
                                v-model="employee" :options="employees" label-key="label" :multiple="false"
                                :disabled="saving || !employees.length" portal plain-selection searchable
                                :placeholder="employeesBusy ? 'Загрузка…' : employees.length ? 'Выберите сотрудника' : 'Нет сотрудников'"
                                search-placeholder="Поиск по ФИО" />
                            <button v-if="employeeError" type="button" class="btn btn-link btn-sm text-danger p-0" @click="loadEmployees">
                                Не удалось загрузить сотрудников. Повторить
                            </button>
                        </div>
                        <label v-if="!marketplace" class="col-md-3">Дата доставки<input type="date" v-model="details.delivery_date" class="form-control form-control-sm mt-1"></label>
                        <label v-else class="col-md-3">Номер заказа
                            <input type="text" v-model="details.marketplace_number" class="form-control form-control-sm mt-1" placeholder="Необязательно">
                        </label>
                        <label class="col-12">Комментарий<textarea rows="1" placeholder="Например, адрес или удобное время доставки" v-model.trim="details.comment" class="form-control form-control-sm mt-1"></textarea></label>
                    </div>
                </section>
                <label v-if="original?.message" class="d-block mb-3">Текст заказа<input class="form-control form-control-sm" v-model="details.message"></label>
                <template v-if="!fromEstimate">
                <h3 class="fs-6 mb-2 d-flex align-items-center gap-2"><i class="bi bi-box-seam text-primary" aria-hidden="true"></i>Товары
                    <span class="badge rounded-pill bg-primary-subtle text-primary">{{ items.length }}</span>
                </h3>
                <div v-if="!loading && !categories.length" class="alert alert-warning py-2">Добавьте категорию в разделе «Расходы» → «Категории расходов».</div>
                <section class="items mb-2" aria-label="Позиции заказа">
                    <div v-for="(item,i) in items" :key="item.key" class="item" role="group" :aria-label="'Позиция '+(i+1)">
                        <span class="item-index">{{ i+1 }}</span>
                        <input required v-model.trim="item.item_name" class="form-control form-control-sm item-name"
                            placeholder="Наименование товара" aria-label="Наименование товара" title="Наименование товара">
                        <MultiSelect class="item-category" compact-scroll :menu-min-width="240" :model-value="categorySelection(item)" :options="categoryOptions(item)"
                            label-key="label" :multiple="false" searchable plain-selection portal :disabled="saving || item.categoryLocked"
                            :title="item.categoryLocked ? 'Для смены категории отмените получение товара' : 'Категория расходов'"
                            placeholder="Категория расходов" search-placeholder="Поиск категории" aria-label="Категория расходов"
                            @update:model-value="chooseCategory(item,$event[0])" />
                        <input required type="number" step="any" min="0" v-model.number="item.quantity" class="form-control form-control-sm item-count"
                            placeholder="Кол-во" aria-label="Количество" title="Количество">
                        <select required v-model="item.unit" class="form-select form-select-sm item-unit"
                            aria-label="Единица измерения" title="Единица измерения">
                            <option v-if="item.unit && !units.includes(item.unit)" :value="item.unit" hidden>{{ item.unit }}</option>
                            <option v-for="unit in units" :key="unit" :value="unit">{{ unit }}</option>
                        </select>
                        <MoneyInputComponent v-model="item.price_order" class="form-control form-control-sm item-price"
                            placeholder="Цена/ед., ₽" aria-label="Цена за единицу, ₽" title="Цена за единицу, ₽"/>
                        <div class="item-extra">
                            <label v-if="marketplace" class="delivery" title="Дата доставки">
                                <input v-model="item.delivery_date" type="date" class="form-control form-control-sm" :aria-label="'Дата доставки товара '+(i+1)">
                            </label>
                            <div class="item-link">
                            <i class="bi bi-link-45deg" aria-hidden="true"></i>
                            <input type="url" pattern="https?://.+" v-model.trim="item.product_url" class="form-control form-control-sm"
                                placeholder="Ссылка на товар" aria-label="Ссылка на товар" title="Ссылка на товар">
                            </div>
                        </div>
                        <button v-if="items.length>1" type="button" class="btn btn-sm item-remove" :aria-label="'Удалить позицию '+(i+1)" title="Удалить позицию" @click="items.splice(i,1)"><i class="bi bi-trash"></i></button>
                    </div>
                </section>
                </template>
                <template v-else>
                <div v-if="catalogError" class="alert alert-danger">{{ catalogError }} <button type="button" class="btn btn-sm btn-outline-danger" @click="changeMode">Повторить</button></div>
                <div v-if="catalogBusy" role="status">Загружаем товары…</div>
                <section v-if="selected.length" class="border rounded-3 mb-3">
                    <h3 class="fs-6 p-2 mb-0">В заказе <span class="text-secondary">{{ selected.length }}</span></h3>
                    <div class="table-responsive selected">
                        <table class="table table-sm align-middle mb-0">
                            <thead class="table-light"><tr><th>Наименование</th><th>Ед. изм.</th><th>По смете</th><th>Заказать</th><th v-if="marketplace">Дата доставки</th><th aria-label="Действия"></th></tr></thead>
                            <tbody><tr v-for="m in selected" :key="m.ID">
                                <td class="name">{{ m.Name }}<small class="d-block text-secondary">{{ m.Estimate?.name }}</small></td>
                                <td>{{ m.TypeUnit }}</td><td>{{ m.Quantity }}</td>
                                <td><input v-model.number="quantities[m.ID]" type="number" step="0.01" min="0.01" required
                                    :aria-label="'Количество: '+m.Name" class="form-control form-control-sm quantity"></td>
                                <td v-if="marketplace"><input type="date" v-model="estimateDates[m.ID]" class="form-control form-control-sm" :aria-label="'Дата доставки: '+m.Name"></td>
                                <td><button class="btn btn-sm text-danger" type="button" aria-label="Убрать товар" @click="remove(m)"><i class="bi bi-trash"></i></button></td>
                            </tr></tbody>
                        </table>
                    </div>
                </section>
                <div class="d-flex gap-2 mb-2 flex-wrap align-items-center filters">
                    <h3 class="fs-6 mb-0 me-auto">Товары</h3>
                    <select v-model="estimate" aria-label="Смета" class="form-select form-select-sm">
                        <option value="">Все сметы</option>
                        <option v-for="e in estimates" :key="e.ID" :value="e.ID">{{ e.name }}</option>
                    </select>
                    <input type="search" v-model="query" aria-label="Поиск товаров" placeholder="Поиск по наименованию" class="form-control form-control-sm">
                </div>
                <div class="table-responsive border rounded-3 catalog">
                    <table class="table table-sm table-hover align-middle mb-0">
                        <thead class="table-light"><tr>
                            <th aria-label="Выбор"></th><th>№</th><th>Смета</th><th>Наименование</th>
                            <th>Ед. изм.</th><th>Кол-во</th><th>Цена</th><th>Сумма</th>
                        </tr></thead>
                        <tbody>
                            <tr v-for="m in filtered" :key="m.ID" :class="{'table-primary':m.ID in quantities}">
                                <td><input :id="'choose-material-'+m.ID" type="checkbox" class="form-check-input"
                                    :checked="m.ID in quantities" @change="toggle(m,$event.target)"></td>
                                <td>{{ m.IdSmeta }}</td><td>{{ m.Estimate?.name || '—' }}</td>
                                <td class="name"><label :for="'choose-material-'+m.ID">{{ m.Name }}</label></td>
                                <td>{{ m.TypeUnit }}</td><td>{{ m.Quantity }}</td><td>{{ m.PriceSmeta }}</td>
                                <td>{{ (m.PriceSmeta*m.Quantity).toFixed(2) }}</td>
                            </tr>
                            <tr v-if="!filtered.length"><td colspan="8" class="text-center text-secondary py-3">{{ materials.length ? 'Товары не найдены' : 'В договоре пока нет товаров' }}</td></tr>
                        </tbody>
                    </table>
                </div>
                </template>
            </fieldset>
        </form>
        <template #footer>
                    <div v-if="!fromEstimate && !loading && !loadError" class="d-flex align-items-center gap-2 flex-wrap me-auto">
                        <div class="d-flex align-items-baseline gap-2 flex-wrap">
                            <span>Итого</span>
                            <output class="fs-6 fw-semibold">{{ money(summary.cents) }}</output>
                            <small v-if="summary.partial" class="text-secondary">Учтены только позиции с ценой</small>
                        </div>
                        <button class="btn btn-sm add-item d-inline-flex align-items-center gap-2 rounded-2 px-3" type="button" :disabled="saving" @click="items.push(newItem())">
                            <i class="bi bi-plus-circle" aria-hidden="true"></i>Добавить позицию
                        </button>
                    </div>

            <span v-if="error" class="text-danger small me-auto" role="alert">{{ error }}</span>
            <span v-else-if="fromEstimate && selected.length && !validQuantity" class="text-danger small me-auto">Укажите количество больше нуля.</span>
            <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="saving" @click="emit('close')">Отмена</button>
            <button form="create-order" type="submit" class="btn btn-sm btn-primary" :disabled="!ready">
                {{ saving?'Сохранение…':order?'Сохранить изменения':'Создать заказ' }}
            </button>
        </template>
    </WorkOrderDialog>
</template>

<script setup>
import {computed, onBeforeUnmount, onMounted, reactive, ref} from 'vue'
import api from '../../api'
import WorkOrderDialog from './Agreement/WorkOrderDialog.vue'
import MultiSelect from '../MultiSelect.vue'
import {mtrSections} from './MTR/mtrSections'
import {amounts,money} from './orderSummary'
import MoneyInputComponent from '../MoneyInputComponent.vue'
import {fullName} from './wordEmployee.js'

const props = defineProps({order:Object,agreementId:{type:Number,required:true}})
const emit = defineEmits(['close','saved'])
const loading = ref(true), loadError = ref(''), saving = ref(false), error = ref('')
const materials = ref([])
const newSupplier = ref('')
const cleanName = value => value.trim().replace(/\s+/g,' ')
const supplierOptions = computed(()=>newSupplier.value ? [...suppliers.value,{ID:'new',Name:newSupplier.value}] : suppliers.value)
function canAddSupplier(query){
    const name=cleanName(query).toLowerCase()
    return name && !supplierOptions.value.some(s=>cleanName(s.Name).toLowerCase()===name)
}
function chooseNewSupplier(query,select){
    newSupplier.value=cleanName(query)
    select('new')
}
const estimate = ref(''), query = ref(''), quantities = reactive({})
const controller = new AbortController()
onBeforeUnmount(()=>controller.abort())
const fromEstimate = ref(false), supplier = ref([]), suppliers = ref([])
const marketplace = computed(()=>suppliers.value.find(s=>s.ID===supplier.value[0])?.marketplace === true)
const estimateDates = reactive({})
const categories = ref([])
const choices = computed(()=>categories.value.flatMap(c=>{
    const sections=mtrSections.filter(section=>c.mtr_sections?.includes(section.global))
    return (sections.length?sections:[null]).map(section=>({
        ID:c.ID+':'+(section?.label || 'Без категории'), id:c.ID,
        label:section ? c.name+' · '+section.label : c.name,
        category:section?.label || 'Без категории'
    }))
}))
function categorySelection(item){
    if(!item.expense_category_id)return item.category?['legacy']:[]
    const options=choices.value.filter(c=>c.id===item.expense_category_id)
    if(options.length===1)return [options[0].ID]
    return options.filter(c=>c.category===item.category).map(c=>c.ID)
}
function categoryOptions(item){
    if(!item.expense_category_id && item.category)return [{ID:'legacy',label:item.category+' · старый заказ'},...choices.value]
    return choices.value
}
function chooseCategory(item,id){
    const option=choices.value.find(c=>c.ID===id)
    if(!option)return
    item.expense_category_id=option.id
    item.category=option.category
}
const original = props.order
const details = reactive({delivery_date:original?.delivery_date || '',marketplace_number:original?.marketplace_number || '',comment:original?.comment || '',message:original?.message || ''})
const employee = ref([]), employees = ref([]), employeesBusy = ref(false), employeeError = ref(false)
async function loadEmployees(){
    employeesBusy.value = true
    employeeError.value = false
    try {
        const {data} = await api.get('/employee-options',{signal:controller.signal})
        employees.value = (data || []).map(card=>{
            const name = fullName(card)
            return {ID:card.ID, name, label:name+' · № '+card.ID}
        }).sort((a,b)=>a.label.localeCompare(b.label,'ru'))
        if(original?.recipient){
            const matches=employees.value.filter(e=>e.name===original.recipient)
            if(matches.length===1) employee.value=[matches[0].ID]
            else employees.value.unshift({ID:'saved',name:original.recipient,label:original.recipient})
        }
    } catch {
        employeeError.value = true
    } finally { employeesBusy.value = false }
}
if(original?.recipient){
    employee.value=['saved']
    employees.value=[{ID:'saved',name:original.recipient,label:original.recipient}]
}
onMounted(loadEmployees)
let key = 0
const units = ['шт','кг','т','м','м²','м³','к-т']
const newItem = ()=>({key:++key,item_name:'',category:'',expense_category_id:0,quantity:1,delivery_date:'',price_order:'',unit:'шт',product_url:''})
const items = ref([newItem()])
const summary = computed(()=>amounts(items.value))
const previousIds = new Map()
if(original){
    fromEstimate.value=!original.manual
    const id=original.supplier_id || original.manager_card?.supplier_id
    if(id) supplier.value=[id]
    if(original.manual && original.materials?.length){
        items.value=original.materials.map(({ID,item_name,category,expense_category_id,quantity,unit,product_url,price_order,delivery_date,received,mtr_posted})=>({
            categoryLocked:!!(received || mtr_posted),
            key:++key,delivery_date:delivery_date || original.delivery_date || '',price_order:price_order || '',ID,item_name,category,expense_category_id,quantity,unit:unit || 'шт',product_url
        }))
    } else {
        for(const row of original.materials || []){
            quantities[row.material_id]=row.quantity
            previousIds.set(row.material_id,row.ID)
            estimateDates[row.material_id]=row.delivery_date || original.delivery_date || ''
        }
    }
}
const catalogBusy = ref(false), catalogError = ref('')
let loaded = false
async function changeMode(){
    error.value = ''
    if (!fromEstimate.value || loaded || catalogBusy.value) return
    catalogBusy.value = true
    catalogError.value = ''
    try {
        const catalog = await api.get('/materials',{signal:controller.signal})
        materials.value = (catalog.data || []).filter(m=>!m.estimate_id || m.Estimate?.agreement_id===props.agreementId)
        if([...previousIds.keys()].some(id=>!materials.value.some(m=>m.ID===id))){
            materials.value=[]
            catalogError.value='Не все товары заказа доступны в смете.'
            return
        }
        loaded = true
    } catch {
        catalogError.value = 'Не удалось загрузить товары.'
    } finally { catalogBusy.value = false }
}
onMounted(load)

async function load(){
    loading.value = true
    loadError.value = ''
    try {
        const options = {signal:controller.signal}
        const [supplierList,categoryList]=await Promise.all([api.get('/suppliers',options),api.get('/expense-categories',options)])
        suppliers.value = supplierList.data || []
        categories.value = categoryList.data || []
        if(original && supplier.value.length && !suppliers.value.some(s=>s.ID===supplier.value[0])){
            suppliers.value.push({ID:supplier.value[0],Name:original.supplier_name || 'Поставщик недоступен'})
        }
        await changeMode()

    } catch (e) {
        if (!controller.signal.aborted) loadError.value = 'Не удалось загрузить данные заказа.'
    } finally { loading.value = false }
}
const estimates = computed(()=>[...new Map(materials.value.filter(m=>m.estimate_id).map(m=>[m.estimate_id,m.Estimate])).values()])
const filtered = computed(()=>{
    const text = query.value.trim().toLowerCase()
    return materials.value.filter(m=>(!estimate.value || m.estimate_id===estimate.value) && m.Name.toLowerCase().includes(text))
})
const selected = computed(()=>materials.value.filter(m=>m.ID in quantities))
const validQuantity = computed(()=>selected.value.every(m=>Number.isFinite(quantities[m.ID]) && quantities[m.ID]>0))
const ready = computed(()=>!loading.value && !loadError.value && !saving.value && (fromEstimate.value
    ? !catalogBusy.value && supplier.value.length && selected.value.length && validQuantity.value
    : items.value.every(m=>m.item_name && categorySelection(m).length && m.unit && m.quantity>0 &&
        (m.price_order==='' || /^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(m.price_order)))))

function remove(m) {
    if (window.confirm('Убрать товар из заказа?')) delete quantities[m.ID]
}
function toggle(m,input) {
    if (input.checked) quantities[m.ID]=m.Quantity
    else {remove(m);input.checked=m.ID in quantities}
}
async function submit(){
    if(!ready.value)return
    saving.value=true
    error.value=''
    try{
        const endpoint=original ? `/agreements/orders/${original.ID}/update` : '/order/create'
        await api.post(endpoint,{
            UpdatedAt:original?.UpdatedAt,
            manual:!fromEstimate.value, agreement_id:props.agreementId, ...details,
            delivery_date:marketplace.value ? '' : details.delivery_date,
            marketplace_number:marketplace.value ? details.marketplace_number.trim() : '',
            recipient:employees.value.find(person=>person.ID===employee.value[0])?.name || '',
            supplier_id:supplier.value[0]==='new' ? null : supplier.value[0] ?? null,
            supplier_name:supplier.value[0]==='new' ? newSupplier.value : '',
            materials:fromEstimate.value
                ? selected.value.map(m=>({ID:previousIds.get(m.ID),material_id:m.ID,quantity:quantities[m.ID],delivery_date:marketplace.value ? estimateDates[m.ID] || '' : ''}))
                : items.value.map(({key,categoryLocked,...item})=>({...item,delivery_date:marketplace.value ? item.delivery_date : '',price_order:Number(item.price_order)}))
        })
        emit('saved')
    }catch(e){
        error.value=typeof e.response?.data==='string' ? e.response.data : 'Не удалось сохранить заказ. Проверьте соединение.'
    }finally{saving.value=false}
}
</script>

<style scoped>
:global(.purchase-dialog .modal-title.fs-6){font-size:17px!important}
:global(.purchase-dialog .modal-header){padding:12px 16px}
:global(.purchase-dialog .modal-body){font-size:13px}
:global(.purchase-dialog .modal-dialog.wide-dialog){max-width:min(1280px,calc(100% - 32px));margin-inline:auto}
.order-form {font-size:13px}
.items {container-type:inline-size;border:1px solid var(--bs-border-color);border-radius:.5rem;background:var(--bs-tertiary-bg)}
.item {display:grid;align-items:center;gap:.5rem;padding:.625rem;grid-template-columns:1.6rem minmax(0,2fr) 13rem 6rem 5.5rem 7rem minmax(0,1fr) auto;grid-template-areas:"idx name category count unit price link remove"}
.item + .item {border-top:1px solid var(--bs-border-color)}
.item > * {min-width:0}
.item-index {grid-area:idx;text-align:center;color:var(--bs-secondary-color);font-variant-numeric:tabular-nums}
.item-name {grid-area:name}
.item-category {grid-area:category;min-width:0}
.item-count {grid-area:count}
.item-unit {grid-area:unit}
.item-price {grid-area:price}
.item-extra {grid-area:link;display:flex;align-items:center;gap:.5rem;flex-wrap:wrap}
.item-link {position:relative;flex:1 1 155px;min-width:0}
.delivery {flex:0 1 235px;color:var(--bs-secondary-color);font-size:12px}
.delivery input {min-width:124px;padding-inline:5px}
@container (min-width:1021px) {
    .item:has(.delivery) {grid-template-columns:24px minmax(0,1fr) clamp(192px,16.9cqw,234px) 84px 80px 105px max(280px,32cqw - 100px) auto}
    /* На узких экранах уменьшаем фиксированную часть названия. */
    .item:not(:has(.delivery)) {grid-template-columns:1.6rem minmax(0,2fr) min(26cqw, calc(300px - .5rem)) 13rem 6rem 5.5rem 7rem minmax(148px,1fr) auto;grid-template-areas:"idx name name category count unit price link remove"}
    .item-extra {flex-wrap:nowrap}
    .delivery {flex:0 0 124px}
}
@container (max-width:790px) {
    .delivery {flex-grow:1}
}
.item-link i {position:absolute;left:.5rem;top:50%;transform:translateY(-50%);color:var(--bs-secondary-color);pointer-events:none}
.item-link input {padding-left:1.8rem}
.item-remove {grid-area:remove;color:var(--bs-danger)}
.item-remove:hover {background:var(--bs-danger-bg-subtle)}
.add-item {
    --bs-btn-color:var(--bs-primary);
    --bs-btn-bg:rgba(var(--bs-primary-rgb),.06);
    --bs-btn-hover-color:var(--bs-primary-text-emphasis);
    --bs-btn-hover-bg:rgba(var(--bs-primary-rgb),.12);
    --bs-btn-active-bg:rgba(var(--bs-primary-rgb),.18);
    --bs-btn-focus-shadow-rgb:var(--bs-primary-rgb);
    font-weight:500;
}
@container (max-width: 1020px) {
    .item {grid-template-columns:1.5rem 1fr 13rem 6rem 5.5rem 7rem auto;grid-template-areas:"idx name category count unit price remove" ". link link link link link ."}
}
@container (max-width: 790px) {
    .item {grid-template-columns:1.3rem 1.3fr .7fr auto;grid-template-areas:"idx name name remove" "category category count count" "unit unit price price" "link link link link"}
}
@container (max-width: 375px) {
    .item {grid-template-areas:"idx name name remove" "category category category category" "count count unit unit" "price price price price" "link link link link"}
}
.form-label {font-weight:600}
.filters input,.filters select {width: min(100%, 260px)}
.catalog {max-height:34vh}
.selected {max-height:23vh}
thead {position:sticky;top:0;z-index:1}
th,td {padding:.45rem .6rem;white-space:nowrap}
td.name, .catalog td:nth-child(3) {white-space:normal;overflow-wrap:anywhere;min-width:120px}
.name {width:50%}
.name label {cursor:pointer}
.quantity {width:105px}
</style>
