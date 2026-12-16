<!-- --------- новый код chat: месячная книга, календарные дни и смены по цехам -->
<template><div class="work-order-page">
    <header class="d-flex flex-wrap gap-2 align-items-center mb-3"><h2 class="fs-5 me-auto mb-0">Книга наряд-заданий</h2><button class="btn btn-outline-secondary btn-sm" :disabled="!!editor" @click="referencesOpen=true">Цеха, блоки, позиции, единицы</button><button class="btn btn-primary btn-sm" :disabled="!!editor" @click="createOpen=true">Создать книгу</button></header>
    <div v-if="error" class="alert alert-danger" role="alert">{{ error }} <button class="btn btn-link btn-sm" @click="load">Повторить загрузку</button></div><div v-if="notice" class="alert alert-warning">{{ notice }}</div>
    <div class="border rounded-3 p-3 bg-white"><label class="form-label">Месячная книга</label><select v-model="bookID" :disabled="loading||!!editor" class="form-select form-select-sm" style="max-width:300px" @change="openSelectedBook"><option :value="0" disabled>Выберите месяц</option><option v-for="b in books" :key="b.ID" :value="b.ID">{{ bookLabel(b) }}</option></select><div v-if="!books.length&&!loading" class="text-secondary mt-2">Создайте книгу для нужного месяца.</div></div>
    <div v-if="loading" class="p-3 text-secondary">Загрузка…</div>
    <template v-else-if="book">
        <!-- --------- новый код chat: общий итог и разбивка по цехам и сменам -->
        <section class="shift-summary mt-3" aria-labelledby="month-hours-title">
            <header class="shift-summary-header">
                <div class="shift-summary-title">
                    <span class="shift-summary-icon"><i class="bi bi-bar-chart" aria-hidden="true"></i></span>
                    <h3 id="month-hours-title" class="month-hours-title">Часы за месяц</h3>
                </div>
                <span class="small text-secondary">чел.-ч</span>
            </header>
            <div class="month-hours-grid">
                <div v-for="row in monthHours.rows" :key="row.id ?? 'month'" class="month-hours-card" :class="{'month-hours-total': row.id === null}">
                    <table class="month-hours">
                        <caption>{{ row.label }}</caption>
                        <thead>
                            <tr><th scope="col">Смена</th><th scope="col">Отработано</th><th scope="col">Распределено</th></tr>
                        </thead>
                        <tbody>
                            <tr class="month-hours-subtotal">
                                <th scope="row">Все смены</th>
                                <td>{{ quantityDisplay(row.worked, 2) }}</td>
                                <td>{{ quantityDisplay(row.distributed, 2) }}</td>
                            </tr>
                            <tr v-for="number in row.shiftNumbers" :key="number">
                                <th scope="row">№ {{ number }}</th>
                                <td>{{ quantityDisplay(row.byShift.get(number).worked, 2) }}</td>
                                <td>{{ quantityDisplay(row.byShift.get(number).distributed, 2) }}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </section>
        <!-- --------- конец нового кода chat -->
        <!-- новый код chat: поиск по работам всей месячной книги -->
        <div class="mt-3"><label for="work-book-search" class="form-label">Поиск работы по всей книге</label><input id="work-book-search" v-model="workSearch" :disabled="!!editor" type="search" class="form-control form-control-sm" placeholder="Наименование работы"></div>
        <div v-if="workSearch.trim()" class="border rounded-3 mt-2 overflow-auto" style="max-height:320px">
            <table class="table table-sm mb-0"><thead><tr><th>Дата</th><th>Цех / смена</th><th>Работа</th></tr></thead><tbody><tr v-for="result in searchResults" :key="result.task.ID" :class="{'accounted-row':result.task.accounted}"><td>{{ result.date.split('-').reverse().join('.') }}</td><td>{{ shopName(result.shift.workshop_id) }} / {{ result.shift.number }}</td><td><button type="button" class="btn btn-link btn-sm p-0 text-start" :disabled="!!editor" @click="openSearchResult(result)">{{ result.task.name }}</button></td></tr><tr v-if="!searchResults.length"><td colspan="3">Совпадений нет.</td></tr></tbody></table>
        </div>
        <!-- --------- новый код chat: шаблон, выгрузка и импорт выбранного месяца -->
        <div class="d-flex flex-wrap gap-2 mt-3">
            <button class="btn btn-outline-primary btn-sm" :disabled="!!editor" @click="importOpen=true">Загрузить из Excel</button>
        </div>
        <!-- --------- конец нового кода chat -->
        <div class="d-flex flex-wrap gap-1 my-3" aria-label="Дни книги"><button v-for="day in book.days" :key="day.ID" class="btn btn-sm" :class="dayID===day.ID?'btn-primary':hasEntries(day.ID)?'btn-outline-success':'btn-outline-secondary'" :disabled="!!editor" @click="dayID=day.ID">{{ Number(day.date.slice(-2)) }} <span v-if="hasEntries(day.ID)" aria-label="есть записи">•</span></button></div>
        <div class="d-flex align-items-center justify-content-between"><h3 class="fs-6 mb-0">{{ selectedDay?.date.split('-').reverse().join('.') }}</h3><button class="btn btn-outline-primary btn-sm" :disabled="!!editor||!selectedDay" @click="editor={shift:null,key:Date.now()}">Добавить цех / смену</button></div>
        <div v-if="!dayShifts.length&&!editor" class="text-secondary p-3 border rounded-3 mt-3">Записей за этот день нет.</div>
        <!-- --------- новый код chat: все данные сохранённой смены доступны без открытия формы -->
        <article v-for="{shift, worked, distributed} in (editor ? [] : dayShifts)" :key="shift.ID" class="shift-summary mt-3">
            <header class="shift-summary-header">
                <div class="shift-summary-title">
                    <span class="shift-summary-icon"><i class="bi bi-journal-text" aria-hidden="true"></i></span>
                    <div class="shift-title-line"><h4>{{ shopName(shift.workshop_id) }}</h4><span class="text-black">Смена № {{ shift.number }} · {{ selectedDay?.date.split('-').reverse().join('.') }}</span></div> <!-- новый код chat: чёрный текст смены и даты -->
                </div>
                <div class="shift-summary-actions">
                    <button class="btn btn-outline-primary btn-sm" :disabled="!!editor" @click="editor={shift,key:shift.ID}"><i class="bi bi-pencil me-1" aria-hidden="true"></i>Изменить</button>
                    <button class="btn btn-outline-danger btn-sm" :disabled="!!editor||deleting" @click="removeShift(shift)">Удалить</button>
                </div>
            </header>
            <div class="shift-summary-totals">
                <span>Сотрудники <strong>{{ shift.employees.length }}</strong></span>
                <span>Отработано <strong>{{ quantityDisplay(worked,2) }} ч</strong></span>
                <span>Работы <strong>{{ shift.tasks.length }}</strong></span>
                <span>Распределено <strong>{{ quantityDisplay(distributed,2) }} чел.-ч</strong></span>
                <span v-if="worked>distributed" class="shift-hours-warning">Не распределено: {{ quantityDisplay(worked-distributed,2) }} ч</span>
                <span v-else-if="distributed>worked" class="shift-hours-warning">Превышение: {{ quantityDisplay(distributed-worked,2) }} ч</span> <!-- новый код chat -->
                <span v-else class="shift-hours-complete"><i class="bi bi-check2 me-1" aria-hidden="true"></i>Часы распределены</span>
            </div>
            <div class="shift-summary-content">
                <section class="shift-summary-employees">
                    <h5><i class="bi bi-people me-2" aria-hidden="true"></i>Сотрудники и часы</h5>
                    <table v-if="shift.employees.length" class="shift-employee-table">
                        <thead><tr><th scope="col">Сотрудник</th><th scope="col">Часы</th></tr></thead>
                        <tbody><tr v-for="employee in shift.employees" :key="employee.ID"><td :title="employee.employee_name">{{ compactEmployeeName(employee.employee_name) }}<small v-if="!employee.employee_card_id" class="d-block text-secondary">Внешний сотрудник</small><small v-else-if="!refs.employees.some(e=>e.ID===employee.employee_card_id)" class="d-block text-secondary">Больше не закреплён за договором</small></td><td>{{ quantityDisplay(employee.hours_hundredths,2) }}</td></tr></tbody>
                    </table>
                    <p v-else class="text-secondary mb-0">Сотрудники не указаны.</p>
                </section>
                <section class="shift-summary-works">
                    <p v-if="!shift.tasks.length" class="text-secondary mb-0">Работы пока не добавлены.</p>
                    <!-- --------- новый код chat: работы и материалы в компактной таблице -->
                    <div v-if="shift.tasks.length" class="saved-works-scroll">
                        <table class="saved-works-table">
                            <colgroup><col style="width:30px"><col><col style="width:50px"><col style="width:85px"><col style="width:75px"><col style="width:160px"><col style="width:120px"></colgroup>
                            <thead><tr><th>№</th><th>Наименование работы</th><th class="text-center">Ед.</th><th>Объём</th><th class="text-center">Чел.-ч</th><th class="text-center">Позиция</th><th class="text-center">Блок
                                <button type="button" class="shift-copy btn btn-link btn-sm" aria-label="Скопировать работы смены" title="Скопировать работы смены" @click="copyShift(shift, worked)">
                                    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true">
                                        <rect x="5.5" y="5.5" width="8" height="9" rx="1.5"/>
                                        <path d="M10.5 4V3a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 3v6A1.5 1.5 0 0 0 4 10.5"/>
                                    </svg>
                                </button>
                            </th></tr></thead> <!-- новый код chat: отдельная узкая колонка единиц -->
                            <tbody><template v-for="(task,index) in shift.tasks" :key="task.ID">
                                <tr :id="'book-task-'+task.ID" class="saved-work-row" :class="{'accounted-row':task.accounted,'linked-task':String(task.ID)===linkedTaskID}"> <!-- новый код chat -->
                                    <td class="text-secondary text-center">{{ index+1 }}</td>
                                    <td class="saved-work-name">{{ task.name }} <span v-if="task.accounted" class="small ms-1">· Не учтён</span></td> <!-- новый код chat -->
                                    <td class="text-center">{{ task.unit_id ? unitName(task.unit_id) : '—' }}</td> <!-- новый код chat: единица отдельно от объёма -->
                                    <td>{{ workQuantity(task) ? quantityDisplay(workQuantity(task),3) : '—' }}</td>
                                    <td class="text-center">{{ task.hours_not_specified ? '—' : quantityDisplay(task.hours_hundredths,2) }}</td> <!-- новый код chat -->
                                    <td class="text-center">{{ taskPositionName(task.position_id) }}</td><td class="text-center">{{ taskBlockName(task) }}</td> <!-- новый код chat: значения позиции и блока по центру -->
                                </tr>
                                <tr v-if="task.materials.length" class="saved-material-row"><td></td><td colspan="6"><div class="saved-materials"><span class="text-secondary">Материалы:</span><span v-for="usage in task.materials" :key="usage.ID">{{ materialName(usage.material_id) }} <strong>{{ quantityDisplay(usage.quantity_thousandths) }} {{ materialUnitName(usage.material_id) }}</strong></span></div></td></tr> <!-- новый код chat: учитываем новую колонку -->
                            </template></tbody>
                        </table>
                    </div>
                    <!-- --------- конец нового кода chat -->
                </section>
            </div>
        </article>
        <!-- --------- конец нового кода chat -->
        <WorkOrderShiftComponent v-if="editor&&selectedDay" :key="editor.key" :agreement-id="agreementID" :day-id="dayID" :date="selectedDay.date" :shift="editor.shift" :refs="refs" :materials="materials" @close="editor=null" @saved="saved" />
    </template>
    <div v-if="copyMessage" class="position-fixed bottom-0 end-0 m-3 bg-white border rounded shadow-sm px-3 py-2" role="status">{{ copyMessage }}</div>
    <WorkOrderBookModal v-if="createOpen" :agreement-id="agreementID" @close="createOpen=false" @created="created" />
    <WorkOrderImportModal v-if="importOpen&&book" :agreement-id="agreementID" :book="book" @close="importOpen=false" @saved="importSaved" /> <!-- новый код chat -->
    <WorkOrderReferenceModal v-if="referencesOpen" :agreement-id="agreementID" :refs="refs" @close="referencesOpen=false" @changed="loadReferences" />
</div></template>
<script setup>
import { copyPlainText } from '../../../utils/copyPlainText';
// --------- новый код chat: Excel использует существующий авторизованный API
import WorkOrderImportModal from './WorkOrderImportModal.vue';
import {nextTick} from 'vue'; // новый код chat: переход к работе после загрузки книги
const importOpen=ref(false); // новый код chat: только загрузка журнала
const importSaved=async warning=>{importOpen.value=false;notice.value=warning||'Данные из Excel сохранены.';await loadReferences();await loadBook();};
// --------- конец нового кода chat
import {ref,computed,inject,watch,onBeforeUnmount} from 'vue';import {useRoute,useRouter,onBeforeRouteLeave,onBeforeRouteUpdate} from 'vue-router';import api from '../../../api';import WorkOrderBookModal from './WorkOrderBookModal.vue';import WorkOrderReferenceModal from './WorkOrderReferenceModal.vue';import WorkOrderShiftComponent from './WorkOrderShiftComponent.vue';import {emptyWorkReferences,quantityDisplay,workError,workQuantity} from './workOrderHelpers'; // новый код chat: объёмы до тысячных
import { selectedWorkOrderBookKey } from './agreementNavigation'; // новый код chat
import { rememberSalaryMonth, restoreSalaryMonth } from '../../../utils/salaryMonthStorage'; // новый код chat: месяц книги по договору
const router = useRouter(); // новый код chat
const route=useRoute(),agreementID=computed(()=>String(route.params.id));const refs=ref(emptyWorkReferences()),books=ref([]),materials=ref([]),book=ref(null),bookID=ref(0),dayID=ref(0),editor=ref(null),error=ref(''),notice=ref(''),loading=ref(false),deleting=ref(false),createOpen=ref(false),referencesOpen=ref(false);let version=0;
const bookLabel=b=>new Date(b.year,b.month-1,1).toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
// --------- новый код chat: поиск не ограничивается открытым днём
const workSearch=ref('');
// новый код chat: поиск и ссылки из ведомости используют одну подсветку и прокрутку.
const linkedTaskID = ref('');
function scrollToLinkedTask(){
    if(linkedTaskID.value) document.getElementById('book-task-'+linkedTaskID.value)?.scrollIntoView({block:'center'});
}
async function openSearchResult(result){
    dayID.value = result.shift.day_id;
    linkedTaskID.value = String(result.task.ID);
    workSearch.value = '';
    await nextTick();
    scrollToLinkedTask();
}
const searchResults=computed(()=>{
    const query=workSearch.value.trim().toLocaleLowerCase('ru-RU');
    if(!query)return [];
    const dates=new Map((book.value?.days||[]).map(day=>[day.ID,day.date]));
    return (book.value?.shifts||[]).flatMap(shift=>(shift.tasks||[]).filter(task=>task.name.toLocaleLowerCase('ru-RU').includes(query)).map(task=>({task,shift,date:dates.get(shift.day_id)||''})));
});
// --------- новый код chat: передаём выбранный месяц ссылкам в верхней панели
const selectedBookId = inject(selectedWorkOrderBookKey);
watch(bookID, id => {
    workSearch.value = '';
    selectedBookId.value = id || null;
});
// --------- конец нового кода chat
// --------- конец нового кода chat
const selectedDay=computed(()=>book.value?.days.find(d=>d.ID===dayID.value));
const hasEntries=id=>book.value?.shifts.some(s=>s.day_id===id);const shopName=id=>refs.value.workshops.find(s=>s.ID===id)?.name||'Цех';
// --------- новый код chat: одни и те же итоги смены для дня и выбранного месяца
const shiftsWithHours = computed(() => (book.value?.shifts || []).map(shift => ({
    shift,
    worked: (shift.employees || []).reduce((total, employee) => total + employee.hours_hundredths, 0),
    distributed: allocatedWorkHours(shift.tasks || [])
})));
const dayShifts = computed(() => shiftsWithHours.value.filter(({shift}) => shift.day_id === dayID.value));
const monthHours = computed(() => summarizeWorkOrderHours(shiftsWithHours.value, refs.value.workshops)); // новый код chat
// --------- конец нового кода chat
// --------- новый код chat: названия справочников для подробного просмотра смены
// новый код chat: компактное имя, полное ФИО доступно при наведении.
import { allocatedWorkHours, compactEmployeeName, summarizeWorkOrderHours } from './workOrderHelpers'; // новый код chat
const unitName = id => refs.value.units.find(unit => unit.ID === id)?.name || '—';
const taskBlockName = task => { // новый код chat: поддержка блока без позиции и старых записей
    const position = refs.value.positions.find(row => row.ID === task.position_id);
    return refs.value.blocks.find(block => block.ID === (task.block_id || position?.block_id))?.name || '—';
};
const taskPositionName = id => {
    const position = refs.value.positions.find(row => row.ID === id);
    return position ? position.number : '—'; // новый код chat: в сохранённой таблице только номер
};
const materialName = id => materials.value.find(material => material.ID === id)?.name || `Материал № ${id}`;
const materialUnitName = id => unitName(materials.value.find(material => material.ID === id)?.unit_id);
// --------- конец нового кода chat
const copyMessage = ref('');
let copyTimer;
onBeforeUnmount(() => clearTimeout(copyTimer));

async function copyShift(shift, worked) {
    const date = selectedDay.value.date.split('-').reverse().join('.');
    const name = shopName(shift.workshop_id).trim();
    const shop = name.replace(/^(?:цех\s*)?№?\s*(\d+)$/i, 'Цех № $1');
    const lines = [`----- ${date} ${shop}. Смена ${shift.number}. ${shift.employees.length} человек. ${quantityDisplay(worked, 2)} чел. час.-----`];
    for (const [index, task] of shift.tasks.entries()) {
        const volume = workQuantity(task);
        const quantity = volume ? quantityDisplay(volume, 3) + (task.unit_id ? ' ' + unitName(task.unit_id) : '') : '{ нет объём. раб. }';
        const hours = task.hours_not_specified || task.hours_hundredths == null
            ? '{ нет чел. час }' : quantityDisplay(task.hours_hundredths, 2) + ' чел. час';
        const position = taskPositionName(task.position_id);
        const block = taskBlockName(task);
        lines.push(`${index + 1}. ${task.name.trim()} | ${quantity} | ${hours} | ${position === '—' ? '{ нет поз. }' : 'поз. ' + position} | ${block === '—' ? '{ нет блока }' : block};`);
    }
    try {
        await copyPlainText(lines.join('\n'));
        copyMessage.value = 'Работы смены скопированы';
    } catch {
        copyMessage.value = 'Не удалось скопировать работы смены';
    }
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { copyMessage.value = ''; }, 3000);
}
const loadReferences = async (change) => { // новый код chat: после переноса обновляются и сохранённые работы
    const id = agreementID.value;
    try {
        const res = await api.get(`/agreements/${id}/work-references`);
        if (id !== agreementID.value) return;
        refs.value = res.data;
        if (change?.positionMoved) await loadBook();
    } catch (e) { if (id === agreementID.value) error.value = workError(e); }
};
// --------- новый код chat: восстанавливаем доступную книгу и запоминаем только успешно открытую
const loadBook = async () => {
    if (!bookID.value) return;
    const v = ++version, id = agreementID.value, month = bookID.value;
    loading.value = true;
    error.value = '';
    try {
        const [detail, stock] = await Promise.all([
            api.get(`/agreements/${id}/work-orders/books/${month}`),
            api.get(`/agreements/${id}/warehouse`)
        ]);
        if (v !== version) return;
        book.value = detail.data;
        materials.value = stock.data;
        if (!book.value.days.some(day => day.ID === dayID.value)) {
            dayID.value = book.value.days.find(day => day.date === route.query.date)?.ID || book.value.days[0]?.ID || 0;
        }
        rememberSalaryMonth(id, 'work-orders', month);
    } catch (e) {
        if (v === version) { book.value = null; error.value = workError(e); }
    } finally {
        if (v === version) loading.value = false;
    }
};
const load = async () => {
    if (editor.value && !confirm('Обновить книгу и закрыть несохранённую форму?')) return;
    editor.value = null;
    const v = ++version, id = agreementID.value;
    loading.value = true;
    error.value = '';
    try {
        const [r, b] = await Promise.all([api.get(`/agreements/${id}/work-references`), api.get(`/agreements/${id}/work-orders`)]);
        if (v !== version) return;
        refs.value = r.data;
        books.value = b.data;
        const requested = Number(route.query.book) || bookID.value;
        bookID.value = books.value.find(item => item.ID === requested)?.ID ?? restoreSalaryMonth(id, 'work-orders', books.value) ?? 0;
        await loadBook();
    } catch (e) {
        if (v === version) error.value = workError(e);
    } finally {
        if (v === version) loading.value = false;
    }
};

async function openSelectedBook() {
    dayID.value = 0;
    const nextBook = String(bookID.value);
    if (route.query.date !== undefined || (route.query.book !== undefined && route.query.book !== nextBook)) {
        const query = {...route.query, book: nextBook};
        delete query.date;
        delete query.task;
        // При переходе по ссылке на месяц загрузку запускает наблюдатель маршрута.
        await router.replace({path: route.path, query, hash: route.hash});
        return;
    }
    await loadBook();
}
const created=async b=>{createOpen.value=false;books.value.unshift(b);bookID.value=b.ID;await openSelectedBook();};
// --------- конец нового кода chat
const saved=async warning=>{editor.value=null;notice.value=warning||'';await loadReferences();await loadBook();};
const removeShift=async shift=>{if(!confirm('Удалить запись смены, сотрудников и работы? Материалы вернутся на склад.'))return;deleting.value=true;try{await api.delete(`/agreements/${agreementID.value}/work-orders/shifts/${shift.ID}`,{params:{version:shift.version}});await loadBook();}catch(e){error.value=workError(e);}finally{deleting.value=false;}};
const canLeave=()=>!editor.value||confirm('Покинуть книгу без сохранения открытой формы?');onBeforeRouteLeave(canLeave);onBeforeRouteUpdate(canLeave);
watch(()=>route.fullPath,async path=>{
    linkedTaskID.value = String(route.query.task || '');
    importOpen.value=false;editor.value=null;book.value=null;dayID.value=0;bookID.value=0;createOpen.value=false;referencesOpen.value=false;notice.value='';workSearch.value='';
    await load();
    await nextTick();
    if(route.fullPath===path)scrollToLinkedTask();
},{immediate:true});onBeforeUnmount(()=>version++);
</script>
<style scoped>
.shift-copy { position:absolute; right:3px; top:50%; transform:translateY(-50%); padding:2px 4px; border:0; line-height:1; }
.saved-works-table .linked-task>td {background:#e2efff;box-shadow:inset 0 1px #93baf0,inset 0 -1px #93baf0;}
.saved-works-table .linked-task>td:first-child {border-left:3px solid #0d6efd;}
/* --------- новый код chat: сводка часов в стиле карточек смен и статистики расходов */
.month-hours-title { margin: 0; font-size: 14px; font-weight: 600; }
.month-hours-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 270px), 1fr)); gap: 8px; padding: 0 12px 12px; }
.month-hours-card { min-width: 0; overflow-x: auto; padding: 8px 12px; border: 1px solid #dfe5ed; border-radius: 8px; background: #f8f9fb; }
.month-hours-total { background: #f3f7fd; border-color: #d3e2f5; }
.month-hours { width: 100%; color: #212529; font-size: 13px; font-variant-numeric: tabular-nums; }
.month-hours caption { caption-side: top; padding: 0 0 4px; color: inherit; font-weight: 600; overflow-wrap: anywhere; }
.month-hours th, .month-hours td { padding: 3px 4px; text-align: right; }
.month-hours th:first-child { padding-left: 0; text-align: left; }
.month-hours :is(th, td):last-child { padding-right: 0; }
.month-hours thead th { color: #526174; font-size: 12px; font-weight: 500; border-bottom: 1px solid #dfe5ed; }
.month-hours tbody th { font-weight: 400; }
.month-hours-subtotal td { font-size: 15px; font-weight: 600; }
.month-hours tbody tr + tr { border-top: 1px solid #e5e9ef; }
/* --------- конец нового кода chat */
/* новый код chat: отметка исключённых работ в книге и поиске */
.accounted-row>td{background:#fce8e8;}
.work-order-page {font-size:13px;} :deep(.btn),:deep(.form-control),:deep(.form-select){font-size:13px;} :deep(label){font-weight:500;}
/* --------- новый код chat: подробная карточка смены, без скрытых данных */
.shift-summary { border: 1px solid #dfe5ed; border-radius: 10px; background: #fff; color: #212529; }
.shift-summary-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 12px; } /* новый код chat: компактная шапка */
.shift-summary-title { display: flex; align-items: center; gap: 10px; min-width: 0; }
.shift-title-line { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; } /* новый код chat */
.shift-summary-title h4 { margin: 0; font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.shift-summary-icon { display: grid; place-items: center; flex-shrink: 0; width: 28px; height: 28px; border-radius: 7px; background: #edf4ff; color: #0d6efd; font-size: 15px; }
.shift-summary-actions { display: flex; gap: 8px; margin-left: auto; }
.shift-summary-totals { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 18px; padding: 6px 12px; border-top: 1px solid #edf0f4; border-bottom: 1px solid #edf0f4; background: #f8f9fb; font-size: 12px; } /* новый код chat */
.shift-summary-totals strong { margin-left: 5px; color: #000; font-weight: 600; }
.shift-hours-warning, .shift-hours-complete { margin-left: auto; border-radius: 20px; padding: 3px 9px; font-size: 12px; }
.shift-hours-warning { background: #fff3cd; color: #664d03; }
.shift-hours-complete { background: #edf8f1; color: #21653f; }
.shift-summary-content { display: grid; grid-template-columns: 260px minmax(0, 1fr); } /* новый код chat: больше места работам */
.shift-summary-employees, .shift-summary-works { min-width: 0; padding: 8px; }
.shift-summary-employees { border-right: 1px solid #edf0f4; }
.shift-summary-content h5 { font-size: 13px; font-weight: 600; margin: 0 0 8px; }
.shift-employee-table { width: 100%; border-collapse: collapse; }
.shift-employee-table th { color: #526174; font-size: 12px; font-weight: 500; padding-bottom: 6px; }
.shift-employee-table td { padding: 5px 0; border-top: 1px solid #edf0f4; vertical-align: top; overflow-wrap: anywhere; } /* новый код chat */
.shift-employee-table th:last-child, .shift-employee-table td:last-child { text-align: right; white-space: nowrap; padding-left: 12px; }
.shift-employee-table td:last-child { font-weight: 600; }
/* --------- новый код chat: все данные работ видны в строках, без отдельных карточек */
.saved-works-scroll { overflow:auto; max-height:65vh; }
.saved-works-table { width:100%; min-width:760px; table-layout:fixed; border-collapse:collapse; font-size:13px; }
.saved-works-table th { position:sticky; top:0; z-index:1; background:#f1f4f8; font-size:12px; font-weight:500; padding:7px 6px; box-shadow:0 1px #dfe5ed; }
.saved-works-table td { padding:7px 6px; vertical-align:top; overflow-wrap:anywhere; }
.saved-work-row td { border-top:1px solid #e5e9ef; }
.saved-work-name { white-space:pre-wrap; color:#111; }
.saved-material-row td { background:#f8fafc; padding-top:4px; padding-bottom:5px; }
.saved-materials { display:flex; flex-wrap:wrap; gap:4px 16px; font-size:12px; }
.saved-materials strong { margin-left:5px; font-weight:500; }
/* --------- конец нового кода chat */
@media (max-width: 991px) {
    .shift-summary-content { grid-template-columns: minmax(0, 1fr); }
    .shift-summary-employees { border-right: 0; border-bottom: 1px solid #edf0f4; }
}
@media (max-width: 575px) {
    .shift-summary-header, .shift-summary-employees, .shift-summary-works { padding: 10px; } /* новый код chat */
    .shift-summary-totals { padding: 6px 10px; gap: 6px 12px; }
    .shift-hours-warning, .shift-hours-complete { margin-left: 0; }
}
/* --------- конец нового кода chat */
</style>
<!-- --------- конец нового кода chat -->
