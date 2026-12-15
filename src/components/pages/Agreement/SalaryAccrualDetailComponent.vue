<!-- --------- новый код chat: подробности начисления сотрудника -->
<template>
    <Teleport to="body">
    <!-- новый код chat: стандартное модальное окно Bootstrap -->
    <div ref="dialog" class="modal salary-detail" tabindex="-1" aria-labelledby="salary-detail-title" aria-hidden="true">
      <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable salary-dialog"><div class="modal-content">
        <!-- новый код chat: постоянная шапка с сотрудником и состоянием расчёта -->
            <div class="modal-header salary-header">
                <div class="salary-avatar" aria-hidden="true"><i class="bi bi-person"></i></div>
                <div class="flex-grow-1">
                    <h5 id="salary-detail-title" class="mb-0">
                        <router-link v-if="employeeRights.view_employees" :to="{ name: 'employee-card-detail', params: { id: accrual.employee_card_id } }" class="salary-employee-link">{{ accrual.employee_name }}</router-link>
                        <span v-else>{{ accrual.employee_name }}</span>
                    </h5>
                    <div class="salary-header-meta">
                        <span><i class="bi bi-calendar3 me-1" aria-hidden="true"></i> {{ monthLabel }}</span>
                        <span class="salary-state" :class="approved ? 'salary-state-approved' : 'salary-state-draft'">
                            <i :class="approved ? 'bi bi-check2-all' : accrual.has_draft ? 'bi bi-check2' : 'bi bi-calculator'" aria-hidden="true"></i>
                            {{ approved ? 'Согласовано' : accrual.has_draft ? 'Выплата сохранена' : 'Расчёт' }}
                        </span>
                    </div>
                </div>
                <button class="btn-close" aria-label="Закрыть" @click="close"></button>
            </div>
        <div class="modal-body p-3">
            <section class="salary-payment-panel mb-3" :class="{ 'payment-approved': approved }">
              <div class="salary-payment-grid">
                <div class="salary-payable">
                    <span class="salary-total-label">Итого</span>
                    <strong class="d-block salary-payable-amount">{{ money(Math.max(0, previewPayable)) }}</strong>
                <div v-if="previewPayable < 0" class="text-secondary small mb-2">Расчётный остаток: {{ money(previewPayable) }}</div>
                </div>
                <div class="salary-input-group">
                <label for="salary-detail-payment" class="form-label">Выплата, ₽</label>
                <MoneyInputComponent id="salary-detail-payment" v-model="editedPayment" class="form-control form-control-sm" :disabled="approved || busy || accrual.has_draft" :class="{'is-invalid': !paymentPreview}" /> <!-- новый код chat: сохранённая выплата заблокирована до сброса -->
                <div v-if="!paymentPreview" class="text-danger small mt-1">Введите неотрицательную сумму до копеек.</div>
                </div>
                <div v-if="approved || employeeRights.approve_payments || differsFromCalculation || accrual.has_draft" class="salary-actions">
                    <template v-if="!approved">
                        <button v-if="differsFromCalculation" class="btn btn-success btn-sm" :disabled="busy || saving || !paymentPreview || accrual.has_draft" @click="emit('save-payment',{amount:editedPayment,reset:false})">{{ savedPayment ? 'Сохранено' : 'Сохранить' }}</button>
                        <button v-if="accrual.has_draft" class="btn btn-outline-secondary btn-sm" :disabled="busy || saving" @click="emit('save-payment',{amount:'',reset:true})">Сбросить к расчётной</button>
                        <button v-if="employeeRights.approve_payments" class="btn btn-primary btn-sm" :disabled="busy || saving || !paymentPreview || !approvalDate" @click="emit('approve',editedPayment)">Согласовать</button> <!-- новый код chat: синяя кнопка -->
                    </template>
                    <button v-else-if="employeeRights.approve_payments" class="btn btn-outline-secondary btn-sm" :disabled="busy || saving" @click="emit('cancel-approval')">Отменить согласование</button>
                </div>
              </div>
                <div v-if="accrual.draft_reset" class="text-warning-emphasis small mt-2">Исходные данные изменились, сохранённая выплата сброшена.</div>
                <div v-if="actionError" class="alert alert-danger mt-2 mb-0" role="alert">{{ actionError }} <button class="btn btn-sm btn-outline-danger" :disabled="busy || saving" @click="emit('changed')">Обновить расчёт</button></div> <!-- новый код chat: восстановление после конфликта версии -->
            </section>
            <div class="row g-3 mb-3 salary-summary">
                <!-- новый код chat: работа и ставка слева, расчёт зарплаты справа -->
                <div class="col-md-6 d-flex flex-column gap-3">
                    <section class="salary-info-panel h-auto">
                        <h6 class="salary-section-title mb-1">
                            <i class="bi bi-cash" aria-hidden="true"></i> Ставка
                            <small class="text-secondary fw-normal" title="Месяц табеля">{{ String(month.month).padStart(2, '0') }}.{{ month.year }}</small>
                        </h6>
                        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
                            <label for="monthly-shift-rate">Ставка за смену</label>
                            <strong v-if="approved || !employeeRights.edit_shift_rates">{{ money(accrual.salary_rate_kopecks) }}</strong>
                            <div v-else class="input-group input-group-sm w-auto">
                                <MoneyInputComponent id="monthly-shift-rate" v-model="shiftRate" class="form-control" style="max-width: 9em" :disabled="busy || savingRate" />
                                <button type="button" class="btn btn-outline-primary" :disabled="busy || savingRate || !shiftRate || Number(String(shiftRate).replace(',', '.')) === accrual.salary_rate_kopecks / 100" @click="saveRate">Сохранить</button>
                            </div>
                        </div>
                        <div v-if="rateError" class="text-danger small" role="alert">{{ rateError }}</div>
                    </section>
                    <section v-if="canAccess(agreementId, 'timesheet') && !loading && !error" class="salary-info-panel h-auto flex-grow-1">
                        <h6 class="salary-section-title"><i class="bi bi-bar-chart" aria-hidden="true"></i> Статистика за месяц</h6>
                        <dl class="work-metrics">
                            <div><dt>Отработано часов</dt><dd>{{ String(accrual.total_hours ?? 0).replace('.', ',') }}</dd></div>
                            <div><dt>Часов в смене</dt><dd>{{ accrual.shift_hours }}</dd></div>
                            <div><dt>Отработано смен</dt><dd>{{ totalShifts }}</dd></div>
                        </dl>
                        <div v-for="item in attendanceStats" :key="item.label" class="d-flex justify-content-between gap-2">
                            <span>{{ item.label }}</span>
                            <strong>{{ item.days }}</strong>
                        </div>
                    </section>
                    <section v-else class="salary-info-panel h-auto flex-grow-1">
                        <h6 class="salary-section-title mb-2"><i class="bi bi-person-badge" aria-hidden="true"></i> Работа</h6>
                        <dl v-if="!canAccess(agreementId, 'timesheet')" class="work-metrics">
                            <div><dt>Отработано часов</dt><dd>{{ String(accrual.total_hours ?? 0).replace('.', ',') }}</dd></div>
                            <div><dt>Часов в смене</dt><dd>{{ accrual.shift_hours }}</dd></div>
                            <div><dt>Отработано смен</dt><dd>{{ totalShifts }}</dd></div>
                        </dl>
                        <div class="d-flex justify-content-between gap-2 mb-1"><span>Устроен официально</span><strong>{{ accrual.officially_employed ? 'Да' : 'Нет' }}</strong></div>
                        <!-- новый код chat: отметка об алиментах из профиля сотрудника -->
                        <div class="d-flex justify-content-between gap-2 mb-1"><span>Алименты</span><strong>{{ accrual.has_alimony ? 'Да' : 'Нет' }}</strong></div>
                        <div class="d-flex justify-content-between gap-2 mb-1"><span>Оф. зарплата в месяц</span><strong>{{ accrual.officially_employed ? money(accrual.monthly_salary_kopecks || 0) : '—' }}</strong></div>
                    </section>
                </div>
                <div class="col-md-6"><section class="salary-info-panel">
                    <h6 class="salary-section-title"><i class="bi bi-calculator" aria-hidden="true"></i> Расчёт зарплаты</h6>
                    <div v-for="item in financialRows" :key="item.label" class="d-flex justify-content-between gap-2 mb-1">
                        <span>{{ item.label }}</span>
                        <strong :class="{ 'fw-normal text-secondary': Number(item.value ?? 0) === 0 }">{{ money(item.value) }}</strong>
                    </div>
                    <div class="d-flex justify-content-between gap-2 mb-1"><span>Премии</span><strong :class="{ 'fw-normal text-secondary': !Number(accrual.bonuses_kopecks) && !paymentPreview?.bonus }">{{ money(accrual.bonuses_kopecks || 0) }} <span v-if="paymentPreview?.bonus" class="text-success">+ {{ money(paymentPreview.bonus) }}</span></strong></div>
                    <div v-if="paymentPreview?.companyDebt" class="d-flex justify-content-between gap-2 text-danger"><span>Новый долг К.</span><strong>+ {{ money(paymentPreview.companyDebt) }}</strong></div>
                    <div v-if="paymentPreview?.employeeDebt" class="d-flex justify-content-between gap-2 text-danger"><span>Новый долг С.</span><strong>+ {{ money(paymentPreview.employeeDebt) }}</strong></div>
                </section></div>
            </div>
            <div v-if="loading" class="text-secondary" role="status">Загружаем табель и удержания…</div>
            <div v-else-if="error" class="alert alert-danger" role="alert">{{ error }} <button class="btn btn-sm btn-outline-danger" @click="load">Повторить</button></div>
            <template v-else>
                <div v-if="canAccess(agreementId, 'timesheet')" class="row g-3 mb-3">
                    <div class="col-md-6">
                        <section class="salary-calendar-panel h-100">
                            <h6 class="salary-section-title"><i class="bi bi-calendar3" aria-hidden="true"></i> Табель за {{ monthLabel }}</h6>
                            <div class="salary-calendar">
                                <div v-for="weekday in weekdays" :key="weekday" class="calendar-heading">{{ weekday }}</div>
                                <div v-for="(day, index) in calendar" :key="index" class="calendar-day" :class="{'calendar-blank': !day}" :style="{backgroundColor: day ? timesheetColors[day.mark] || '#fff' : undefined}">
                                    <template v-if="day"><span class="calendar-number">{{ day.number }}</span><strong :title="day.worked ? `${day.mark} ч.` : day.mark">{{ day.mark }}<small v-if="day.worked"> ч.</small></strong></template>
                                </div>
                            </div>
                        </section>
                    </div>
                    <div class="col-md-6">
                        <section class="salary-info-panel">
                            <h6 class="salary-section-title mb-2"><i class="bi bi-person-badge" aria-hidden="true"></i> Работа</h6>
                            <div class="d-flex justify-content-between gap-2 mb-1"><span>Устроен официально</span><strong>{{ accrual.officially_employed ? 'Да' : 'Нет' }}</strong></div>
                            <!-- новый код chat: отметка об алиментах из профиля сотрудника -->
                            <div class="d-flex justify-content-between gap-2 mb-1"><span>Алименты</span><strong>{{ accrual.has_alimony ? 'Да' : 'Нет' }}</strong></div>
                            <div class="d-flex justify-content-between gap-2 mb-1"><span>Оф. зарплата в месяц</span><strong>{{ accrual.officially_employed ? money(accrual.monthly_salary_kopecks || 0) : '—' }}</strong></div>
                        </section>
                    </div>
                </div>
                <section v-for="group in groups.filter(g=>canAccess(agreementId,g.section))" :key="group.title" class="salary-record-panel" :class="{ 'penalty-panel': group.isPenalty }">
                    <h6 class="salary-record-heading"><span><i v-if="group.isPenalty" class="bi bi-receipt text-primary me-2" aria-hidden="true"></i>{{ group.title }}<small v-if="group.isPenalty" class="ms-2 text-secondary fw-normal">{{ group.rows.length }}</small></span><strong>{{ money(group.rows.reduce((sum, row) => sum + ((group.isPenalty && row.status !== 'active') || (group.isBonus && row.is_paid) ? 0 : Number(row.amount_kopecks)), 0)) }}</strong></h6> <!-- новый код chat: в сумму удержаний входят только актуальные штрафы -->
                    <p class="salary-record-description">{{ group.description }}</p>
                    <!-- --------- новый код chat: компактные списки вместо таблиц -->
                    <ul v-if="group.rows.length" class="salary-entry-list">
                        <li v-for="row in group.rows" :key="row.ID" class="salary-entry">
                            <div class="salary-entry-content">
                                <div class="salary-entry-date">
                                    <i class="bi bi-calendar3" aria-hidden="true"></i>
                                    <span><span :class="{ 'visually-hidden': group.isPenalty }">{{ group.dateLabel }}: </span>{{ group.isBonus ? monthLabel : dateLabel(row.date) }}</span>
                                </div>
                                <p class="salary-entry-comment" :class="{'salary-entry-empty': !row.comment}">{{ row.comment || 'Без комментария' }}</p>
                            </div>
                            <div class="salary-entry-summary">
                                <strong class="salary-entry-amount">{{ money(row.amount_kopecks) }}</strong>
                                <div v-if="group.isBonus || group.isPenalty || group.isAlimony" class="salary-entry-actions">
                                    <span v-if="group.isAlimony" class="badge rounded-5 border bg-white fw-normal" :class="approved || row.is_settled ? 'text-secondary border-secondary' : 'text-success border-success'">{{ approved || row.is_settled ? 'Закрыты' : 'Актуальны' }}</span> <!-- новый код chat -->
                                    <span v-if="group.isBonus" class="badge rounded-5 border bg-white fw-normal" :class="approved || row.is_paid ? 'text-secondary border-secondary' : 'text-success border-success'">{{ approved || row.is_paid ? 'Выплачена' : 'Не выплачена' }}</span>
                                    <span v-if="group.isPenalty" class="badge rounded-5 fw-medium" :class="statusClass(approved && row.status === 'active' ? 'closed' : row.status)">{{ statusLabel(approved && row.status === 'active' ? 'closed' : row.status) }}</span>
                                    <button v-if="group.isPenalty && canChangePenalty(row)" class="btn btn-sm btn-outline-primary salary-forgive-button"
                                        :disabled="saving || busy" @click="changePenalty(row)">
                                        <i class="bi me-1" :class="row.status === 'forgiven' ? 'bi-arrow-clockwise' : 'bi-arrow-counterclockwise'" aria-hidden="true"></i>
                                        {{ row.status === 'forgiven' ? 'Вернуть' : 'Простить' }}
                                    </button>
                                </div>
                            </div>
                        </li>
                    </ul>
                    <!-- --------- конец нового кода chat -->
                    <p v-else class="salary-empty">{{ group.empty }}</p>
                </section>
            </template>
        </div>
        <!-- новый код chat: кнопка закрытия доступна при прокрутке -->
        <div class="modal-footer salary-footer">
          <nav v-if="rows.length > 1" class="me-auto d-flex gap-2" aria-label="Переключение сотрудников">
            <button v-for="step in [-1, 1]" :key="step" type="button" class="employee-arrow"
                :class="step < 0 ? 'previous' : 'next'" :disabled="busy || saving || savingRate || rowIndex < 0 || !rows[rowIndex + step]"
                :aria-label="step < 0 ? 'Предыдущий сотрудник' : 'Следующий сотрудник'" :title="rows[rowIndex + step]?.employee_name"
                @click="emit('select', rows[rowIndex + step])">
                <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path :d="step < 0 ? 'M15 5 8 12l7 7' : 'M9 5l7 7-7 7'" />
                </svg>
            </button>
          </nav>
          <button class="btn btn-sm btn-outline-secondary" @click="close">Закрыть</button>
        </div>
    </div></div></div>
    </Teleport>
</template>
<!-- --------- конец нового кода chat -->

<script setup>
import { employeeRights } from '../../../utils/agreementAccess';

// --------- новый код chat: данные выбранного сотрудника и календарь табеля
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import api from '../../../api';
import { canAccess } from '../../../utils/agreementAccess'; // новый код chat
import MoneyInputComponent from '../../MoneyInputComponent.vue'; // новый код chat: общее поле денежных сумм
import { Modal } from 'bootstrap/dist/js/bootstrap.bundle.min.js'; // новый код chat: тот же Bootstrap, что подключён в main.js
const props = defineProps({agreementId: {type: [String, Number], required: true}, month: {type: Object, required: true}, accrual: {type: Object, required: true}, rows: {type: Array, required: true}, approved:Boolean, approvalDate:String, paymentAmount:String, busy:Boolean, actionError:String});
const rowIndex = computed(() => props.rows.findIndex(row => row.employee_card_id === props.accrual.employee_card_id));
// --------- новый код chat: параметры согласованной выплаты
// новый код chat: локальный ввод меняет только предварительное отображение до сохранения
const editedPayment = ref(props.paymentAmount ?? '0');
const shiftRate = ref(''), savingRate = ref(false), rateError = ref('');
watch(() => props.accrual, row => {
    shiftRate.value = (row.salary_rate_kopecks / 100).toFixed(2);
    rateError.value = '';
}, {immediate:true});
async function saveRate() {
    if (savingRate.value || props.approved) return;
    savingRate.value = true;
    rateError.value = '';
    try {
        await api.put(`/agreements/${props.agreementId}/timesheetmonth/${props.month.ID}/accruals/rate`, {
            employee_card_id: props.accrual.employee_card_id, rate: String(shiftRate.value), revision: props.accrual.revision
        });
        emit('changed');
    } catch (err) {
        rateError.value = typeof err.response?.data === 'string' ? err.response.data.trim() : 'Не удалось сохранить ставку.';
    } finally { savingRate.value = false; }
}
// новый код chat: сумма алиментов приходит из списка незакрытых удержаний
const previewPayable = computed(() => Number(props.accrual.payable_kopecks));
watch(() => [props.accrual,props.paymentAmount], () => { editedPayment.value = props.paymentAmount ?? '0'; });
const paymentPreview = computed(() => {
    const text = String(editedPayment.value ?? '').replace(',', '.').trim();
    if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
    const [whole,fraction = ''] = text.split('.');
    const cents = BigInt(whole)*100n + BigInt(fraction.padEnd(2,'0'));
    if (cents > 9007199254740991n) return null;
    const value = Number(cents);
    const base = Math.max(0, Number(previewPayable.value));
    return {amount:value,bonus:Math.max(0,value-base),companyDebt:Math.max(0,base-value),employeeDebt:Math.max(0,-Number(previewPayable.value))};
});
// --------- конец нового кода chat
const emit = defineEmits(['close', 'select', 'changed', 'save-payment', 'approve', 'cancel-approval']);
// --------- новый код chat: сохранение отличающейся суммы и финансовая сводка
const differsFromCalculation = computed(() => !!paymentPreview.value && paymentPreview.value.amount !== Math.max(0,Number(previewPayable.value)));
const savedPayment = computed(() => props.accrual.has_draft && paymentPreview.value?.amount === Number(props.accrual.payment_kopecks)); // новый код chat: сравниваем с сохранённой суммой, а не вводом в таблице
const financialRows = computed(() => [
    {label:'Начислено',value:props.accrual.amount_kopecks},
    {label:'Расходы',value:props.accrual.expenses_kopecks || 0},
    {label:'Авансы',value:props.accrual.advances_kopecks || 0},
    {label:'Штрафы',value:props.accrual.penalties_kopecks || 0},
    {label:'Вычет 13%',value:props.accrual.deduction_kopecks || 0},
    {label:'Алименты',value:props.accrual.alimony_kopecks || 0}, // новый код chat
    {label:'Долг К.',value:props.accrual.company_debt_kopecks || 0},
    {label:'Долг С.',value:props.accrual.employee_debt_kopecks || 0},
]);
// --------- конец нового кода chat
const saving = ref(false); // новый код chat: защита от повторной отправки
const dialog = ref(null), loading = ref(true), error = ref('');
const entries = ref([]), advances = ref([]), penalties = ref([]);
const alimonies = ref([]); // новый код chat: список алиментов сотрудника
const expenses = ref([]); // новый код chat: невозмещённые личные расходы
const debts = ref([]); // новый код chat: активные долги расчёта
const bonuses = ref([]); // новый код chat: премии выбранного месяца всех статусов
let version = 0;
// --------- новый код chat: палитра отметок из табеля
const timesheetColors = {
    'Н': '#CED4DA', // новый код chat: не работает на объекте, цвет из табеля
    '':   '#fff',
    'Д':  '#c07ff1',
    'В':  '#fff200',
    'П':  '#dd4433',
    'Б':  '#e97c17',
    '0':  '#fff200',
    '1':  '#B8F0B5',
    '2':  '#A9EBAA',
    '3':  '#9AE69E',
    '4':  '#8BE193',
    '5':  '#7CDC87',
    '6':  '#6DD77B',
    '7':  '#5ED26F',
    '8':  '#4FCD63',
    '9':  '#40C857',
    '10': '#31C34B',
    '11': '#28BE3F',
    '12': '#20B936',
    '13': '#A8D8FF',
    '14': '#94D0FF',
    '15': '#80C8FF',
    '16': '#6BC0FF',
    '17': '#57B8FF',
    '18': '#43B0FF',
    '19': '#2FA8FF',
    '20': '#1B9FFF',
    '21': '#1293F0',
    '22': '#0987E0',
    '23': '#047BD0',
    '24': '#006FC0',
};
let modal = null, previousFocus = null;
const close = () => modal?.hide();
const afterHidden = () => { previousFocus?.focus(); emit('close'); };
// --------- конец нового кода chat
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const money = value => (Number(value) / 100).toLocaleString('ru-RU', {style:'currency', currency:'RUB'});
// --------- новый код chat: смены с одним знаком после запятой, как в начислениях
const totalShifts = computed(() => {
    const hours = Number(props.accrual.total_hours), shiftHours = Number(props.accrual.shift_hours);
    return (shiftHours > 0 && Number.isFinite(hours) ? hours / shiftHours : 0).toLocaleString('ru-RU', {minimumFractionDigits: 1, maximumFractionDigits: 1});
});
// --------- конец нового кода chat
const dateLabel = value => value.split('-').reverse().join('.');
const monthLabel = computed(() => new Date(props.month.year, props.month.month - 1, 1).toLocaleDateString('ru-RU', {month:'long', year:'numeric'}));
const monthPrefix = computed(() => `${props.month.year}-${String(props.month.month).padStart(2, '0')}`);
const calendar = computed(() => {
    const marks = new Map();
    for (const entry of [...entries.value].sort((a,b) => a.ID - b.ID)) marks.set(entry.date, entry.status === 'О' ? 'Н' : entry.status); // новый код chat: старые согласованные снимки
    const offset = (new Date(props.month.year, props.month.month - 1, 1).getDay() + 6) % 7;
    const count = new Date(props.month.year, props.month.month, 0).getDate();
    const days = Array(offset).fill(null);
    for (let number = 1; number <= count; number++) {
        const mark = String(marks.get(`${monthPrefix.value}-${String(number).padStart(2, '0')}`) || '').trim();
        const numeric = /^\d+(?:[.,]\d+)?$/.test(mark);
        days.push({number, mark, worked: numeric && Number(mark.replace(',', '.')) > 0, letter: !!mark && !numeric});
    }
    while (days.length % 7) days.push(null);
    return days;
});
// Считаем отметки по датам отображаемого табеля, включая сохранённые снимки.
const attendanceStats = computed(() => {
    const days = calendar.value.filter(Boolean);
    return [
        { label: 'Отработано дней', days: days.filter(day => day.worked).length },
        { label: 'Прогулы, дней', days: days.filter(day => day.mark === 'П').length },
        { label: 'На больничном, дней', days: days.filter(day => day.mark === 'Б').length },
        { label: 'В дороге, дней', days: days.filter(day => day.mark === 'Д').length },
    ];
});
// новый код chat: закрытые разделы не запрашиваем и не показываем в подробностях.
const readSection=(section,url,fallback=[])=>canAccess(props.agreementId,section)?api.get(url):Promise.resolve({data:fallback});
const groups = computed(() => [
    {section:'debts',title:'Долг компании',description:'Прибавляется к выплате. Активные долги за все месяцы договора.',dateLabel:'Дата начисления',rows:debts.value.filter(row => row.side === 'company'),empty:'Долгов компании нет.'}, // новый код chat
    {section:'debts',title:'Долг сотрудника',description:'Вычитается из выплаты. Активные долги за все месяцы договора.',dateLabel:'Дата начисления',rows:debts.value.filter(row => row.side === 'employee'),empty:'Долгов сотрудника нет.'}, // новый код chat
    {section:'bonuses',title:'Премии', isBonus:true, description:'Премии за выбранный месяц. К выплате прибавляются только невыплаченные.', dateLabel:'Месяц премии', rows:bonuses.value, empty:'Премий за этот месяц нет.'}, // новый код chat
    {section:'expenses',title:'Возмещение расходов', description:'Невозмещённые личные расходы по договору за все месяцы. Прибавляются к выплате.', dateLabel:'Дата расхода', rows:expenses.value, empty:'Невозмещённых личных расходов нет.'}, // новый код chat
    {section:'alimony',title:'Алименты', isAlimony:true, description:'Актуальные алименты сотрудника за все месяцы и договоры. Закрываются при согласовании зарплаты.', dateLabel:'Дата начисления', rows:alimonies.value, empty:'Актуальных алиментов нет.'}, // новый код chat
    {section:'advances',title:'Авансы', description:'Актуальные авансы по договору, учитываемые в начислении.', dateLabel:'Дата выплаты', rows:advances.value, empty:'Актуальных авансов нет.'},
    {section:'penalties',title:'Штрафы', isPenalty:true, description:'Штрафы за месяц выбранного табеля. В сумму удержаний входят только актуальные.', dateLabel:'Дата назначения', rows:penalties.value, empty:'Штрафов за этот месяц нет.'}, // новый код chat: сохраняем видимость прощённых штрафов
]);
// --------- новый код chat: прощение любого актуального штрафа через существующее API
const statusLabel = status => ({active:'Актуален', closed:'Закрыт', forgiven:'Прощён'}[status] || status);
const statusClass = status => ({
    active: 'bg-success-subtle text-success-emphasis',
    forgiven: 'bg-primary-subtle text-primary-emphasis',
}[status] || 'bg-secondary-subtle text-secondary-emphasis');
const canChangePenalty = row => !props.approved && ['active', 'forgiven'].includes(row.status);
const changePenalty = async(row) => {
    if (saving.value || props.busy || !canChangePenalty(row)) return;
    const restore = row.status === 'forgiven';
    const amount = money(row.amount_kopecks);
    const question = restore
        ? `Вернуть штраф на сумму ${amount}? Он снова будет вычитаться из начисления.`
        : `Простить штраф на сумму ${amount}? Он останется в списке, но больше не будет вычитаться из начисления.`;
    if (!window.confirm(question)) return;
    const current = version; saving.value = true;
    try {
        const res = await api.patch(`/agreements/${props.agreementId}/penalties/${row.ID}/status`, {status: restore ? 'active' : 'forgiven'});
        emit('changed');
        if (current !== version) return;
        penalties.value = penalties.value.map(item => item.ID === row.ID ? res.data : item);
    } catch (err) {
        if (current === version) error.value = typeof err.response?.data === 'string' ? err.response.data.trim() : 'Не удалось изменить статус штрафа.';
    } finally { saving.value = false; } // новый код chat: снимаем блокировку и после обновления расчёта
};
// --------- конец нового кода chat
const load = async() => {
    const current = ++version; loading.value = true; error.value = '';
    // --------- новый код chat: календарь и списки из единого расчёта или сохранённого снимка
    if (props.accrual.detail) {
        const detail = props.accrual.detail;
        entries.value = detail.time_sheets || [];
        advances.value = detail.advances || [];
        alimonies.value = detail.alimonies || []; // новый код chat
        penalties.value = detail.penalties || [];
        bonuses.value = detail.bonuses || [];
        debts.value = detail.debts || [];
        expenses.value = (detail.expenses || []).map(row => ({ID:row.ID,date:row.expense_date || row.CreatedAt.slice(0,10),amount_kopecks:Math.round(Number(row.price)*100),comment:row.name})); // новый код chat: дата расхода
        loading.value = false;
        return;
    }
    // --------- конец нового кода chat
    try {
        const [sheet, advanceRows, penaltyRows, expenseRows, alimonyRows, bonusRows] = await Promise.all([ // новый код chat: загрузка премий
            readSection("timesheet",`/agreements/timesheetmonth/detail/${props.month.ID}`,{}),
            readSection("advances",`/agreements/${props.agreementId}/advances`,[]),
            readSection("penalties",`/agreements/${props.agreementId}/penalties`,[]),
            readSection("expenses",`/agreements/${props.agreementId}/expenses`,{}), // новый код chat
            readSection("alimony",`/agreements/${props.agreementId}/alimony`,[]), // новый код chat: общие алименты
            readSection("bonuses",`/agreements/${props.agreementId}/bonuses`,[]), // новый код chat
        ]);
        if (current !== version) return;
        const belongs = row => Number(row.employee_card_id) === Number(props.accrual.employee_card_id);
        const byDate = (a,b) => a.date.localeCompare(b.date) || a.ID - b.ID;
        bonuses.value = (bonusRows.data || []).filter(row => belongs(row) && Number(row.month) === Number(props.month.month) && Number(row.year) === Number(props.month.year)); // новый код chat: премии строго за месяц табеля
        // --------- новый код chat: приводим личные расходы к общему виду списков
        expenses.value = (expenseRows.data.expenses || []).filter(row => belongs(row) && row.account === 'employee' && !row.is_reimbursed).map(row => ({ID:row.ID, date:row.expense_date || row.CreatedAt.slice(0,10), amount_kopecks:Math.round(Number(row.price) * 100), comment:row.name})).sort(byDate); // новый код chat: дата расхода
        // --------- конец нового кода chat
        entries.value = (sheet.data.time_sheets || []).filter(belongs);
        alimonies.value = (alimonyRows.data || []).filter(row => belongs(row) && !row.is_settled).sort(byDate); // новый код chat
        advances.value = (advanceRows.data || []).filter(row => belongs(row) && !row.is_settled).sort(byDate);
        penalties.value = (penaltyRows.data || []).filter(row => belongs(row) && row.date.startsWith(`${monthPrefix.value}-`)).sort(byDate); // новый код chat: все статусы штрафов выбранного месяца
    } catch (err) {
        if (current === version) error.value = typeof err.response?.data === 'string' ? err.response.data.trim() : 'Не удалось загрузить подробности начисления.';
    } finally { if (current === version) loading.value = false; }
};
// --------- новый код chat: открытие и очистка Bootstrap Modal без анимации
watch(() => props.accrual, load); // новый код chat: обновление состава после пересчёта
onMounted(() => {
    previousFocus = document.activeElement;
    dialog.value.addEventListener('hidden.bs.modal', afterHidden);
    modal = new Modal(dialog.value);
    modal.show();
    load();
});
onBeforeUnmount(() => {
    version++;
    dialog.value?.removeEventListener('hidden.bs.modal', afterHidden);
    modal?.hide();
    modal?.dispose();
});
// --------- конец нового кода chat
// --------- конец нового кода chat
</script>

<style scoped>
/* --------- новый код chat: непрозрачное окно и календарь сотрудника */
.salary-detail { font-size: 14px; } /* новый код chat: размеры и фон задаёт Bootstrap Modal */
.salary-calendar { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
.calendar-heading { text-align: center; font-size: 12px; padding: 4px; }
.calendar-day { min-height: 38px; border: 1px solid #e2e6ec; border-radius: 6px; padding: 2px 4px; display: flex; flex-direction: column; }
.calendar-day strong { text-align: center; overflow-wrap: anywhere; font-size: 12px; line-height: 1.2; color: #111; }
.calendar-number { font-size: 11px; line-height: 1.2; }
.calendar-blank { visibility: hidden; }
/* --------- конец нового кода chat */
/* --------- конец нового кода chat */
/* новый код chat: стандартный цвет и подчёркивание ссылки Bootstrap */
.salary-employee-link { color: var(--bs-link-color); text-decoration: underline; }
.salary-employee-link:hover { color: var(--bs-link-hover-color); }
.salary-employee-link:focus-visible { outline: 2px solid #0d6efd; outline-offset: 2px; }

/* --------- новый код chat: современная компоновка в стилистике карточек сайта */
.salary-dialog { max-width: 960px; }
.salary-footer .employee-arrow {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border: 1px solid #dee3e9;
    border-radius: 50%;
    background: #fff;
    color: #0d6efd;
    font-size: 20px;
    line-height: 1;
    cursor: pointer;
    touch-action: manipulation;
    transition: background-color .18s, border-color .18s, color .18s, box-shadow .18s, scale .16s ease-out;
}
.employee-arrow svg { pointer-events: none; transition: transform .18s ease-out; }
.employee-arrow.previous { --arrow-shift: -3px; }
.employee-arrow.next { --arrow-shift: 3px; }
@media (hover: hover) and (pointer: fine) {
    .salary-footer .employee-arrow:enabled:hover {
        background: #0d6efd;
        border-color: #0d6efd;
        color: #fff;
        box-shadow: 0 6px 18px #06377845;
        scale: 1.06;
    }
    .employee-arrow:enabled:hover svg { transform: translateX(var(--arrow-shift)); }
}
.salary-footer .employee-arrow:enabled:active {
    scale: .94;
    background: #0a58ca;
    border-color: #0a58ca;
    color: #fff;
    transition-duration: .08s;
}
.employee-arrow:enabled:active svg { transform: translateX(0); }
.employee-arrow:focus-visible { outline: 3px solid #86b7fe; outline-offset: 3px; }
.salary-footer .employee-arrow:disabled {
    background: #e9ecef;
    color: #8995a5;
    box-shadow: none;
    cursor: default;
}
@media (prefers-reduced-motion: reduce) {
    .salary-footer .employee-arrow, .employee-arrow svg { transition: none; }
    .salary-footer .employee-arrow:enabled:is(:hover, :active) { scale: 1; }
    .employee-arrow:enabled:hover svg { transform: none; }
}
@media (min-width: 1140px) {
    .salary-footer .employee-arrow {
        position: fixed;
        top: calc(50% - 30px);
        width: 60px;
        height: 60px;
        font-size: 28px;
        box-shadow: 0 4px 16px #14213940;
    }
    .employee-arrow.previous { right: calc(50% + 496px); }
    .employee-arrow.next { left: calc(50% + 496px); }
}
.salary-detail .modal-content { border: 1px solid var(--bs-border-color); border-radius: 16px; overflow: hidden; box-shadow: 0 18px 60px #14213926; color: #111827; }
.salary-header { padding: 14px 18px; background: #fff; gap: 12px; }
.salary-avatar {
    display: grid;
    place-items: center;
    flex: 0 0 42px;
    height: 42px;
    border-radius: 12px;
    font-size: 22px;
    background: var(--bs-primary-bg-subtle);
    color: var(--bs-primary);
}
.salary-header h5 { font-size: 18px; font-weight: 600; line-height: 1.4; overflow-wrap: anywhere; }
.salary-header-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 4px; font-size: 12px; color: var(--bs-secondary); }
.salary-state { border-radius: 50rem; padding: 3px 10px; font-size: 11px; font-weight: 500; border: 1px solid; }
.salary-state-approved { color: #146c43; background: #edf8f1; border-color: #b9dfc9; }
.salary-state-draft { color: #084298; background: #eff5ff; border-color: #cfe2ff; }
.salary-detail .modal-body { background: #f7f8fa; }
.salary-info-panel, .salary-calendar-panel, .salary-record-panel { padding: 14px 16px; border: 1px solid #dee3e9; border-radius: 10px; background: #fff; }
.salary-info-panel { height: 100%; }
.salary-section-title { display: flex; align-items: center; gap: 9px; font-size: 14px; font-weight: 600; margin-bottom: 14px; }
.salary-section-title i { color: #0d6efd; font-size: 16px; }
.salary-info-panel > .d-flex { padding: 6px 0; margin-bottom: 0 !important; border-bottom: 1px solid #f0f2f5; font-size: 13px; }
.salary-info-panel > .d-flex:last-child { border-bottom: 0; }
.salary-info-panel strong { text-align: right; font-weight: 600; font-variant-numeric: tabular-nums; }
.work-metrics {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    margin: 12px 0 6px;
    padding: 10px 0;
    background: var(--bs-tertiary-bg);
    border-radius: 8px;
}
.work-metrics > div { display: flex; flex-direction: column; justify-content: space-between; padding: 0 10px; }
.work-metrics > div + div { border-left: 1px solid var(--bs-border-color); }
.work-metrics dt { font-size: 12px; color: var(--bs-secondary); font-weight: 400; }
.work-metrics dd { font-size: 17px; font-weight: 600; margin: 3px 0 0; }
.salary-payment-panel { border: 1px solid #cddffc; border-radius: 10px; background: #f1f6ff; padding: 14px 16px; }
.payment-approved { background: #eef9f2; border-color: #c3e6d0; }
.payment-approved .salary-payable-amount { color: #146c43; }
#salary-detail-payment:disabled { cursor: default; caret-color: transparent; } /* новый код chat: заблокированная выплата без курсора ввода */
.salary-payment-grid { display: grid; grid-template-columns: minmax(0,1fr) minmax(170px, .85fr) auto; align-items: center; gap: 6px 20px; }
.salary-payable, .salary-input-group { display: grid; grid-row: 1 / span 3; grid-template-rows: subgrid; align-items: center; align-self: stretch; }
.salary-payable { overflow-wrap: anywhere; }
.salary-total-label, .salary-input-group .form-label { font-size: 12px; font-weight: 600; color: #41536c; margin: 0; }
.salary-payable-amount { font-size: 26px; font-weight: 600; line-height: 1.25; color: #084298; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.salary-input-group { min-width: 0; }
.salary-input-group :deep(input) { font-size: 15px; min-height: 38px; border-radius: 7px; font-variant-numeric: tabular-nums; }
.salary-actions { display: flex; align-items: center; justify-content: flex-end; gap: 6px; flex-wrap: wrap; max-width: 310px; }
.salary-actions:empty { display: none; }
.salary-actions { grid-area: 2 / 3; }
@media (max-width: 900px) {
    .salary-payment-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .salary-actions { grid-area: 4 / 1 / auto / -1; max-width: none; justify-content: flex-start; }
}
.salary-actions .btn, .salary-footer .btn { font-size: 13px; border-radius: 7px; padding: 6px 12px; }
.calendar-heading { font-weight: 600; color: #344054; }
.salary-record-panel { margin-top: 14px; }
.salary-record-heading { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 8px; font-size: 14px; font-weight: 600; margin-bottom: 6px; }
.salary-record-heading strong { font-size: 14px; font-variant-numeric: tabular-nums; }
/* новый код chat: разделитель между шапкой и списком во всех блоках */
.salary-record-description { font-size: 12px; color: #526174; margin-bottom: 0; padding-bottom: 14px; border-bottom: 1px solid #dee3e9; line-height: 1.5; }
.salary-empty { margin: 0; font-size: 13px; color: #526174; padding: 8px 0 2px; }
.salary-footer { background: #fff; padding: 10px 24px; }
@media (max-width: 575px) {
    .salary-dialog { margin: 8px; }
    .salary-header { padding: 16px; }
    .salary-header h5 { font-size: 16px; }
    .salary-info-panel, .salary-payment-panel, .salary-calendar-panel, .salary-record-panel { padding: 12px; }
    .salary-payment-grid { grid-template-columns: minmax(0, 1fr) minmax(130px, 1fr); column-gap: 8px; }
    .salary-payable-amount { font-size: 18px; }
    .salary-avatar { display: none; }
    .work-metrics > div { padding: 0 5px; }
    .work-metrics dt { font-size: 11px; }
    .salary-calendar { gap: 3px; }
    .calendar-day { min-height: 36px; padding: 2px; }
    .calendar-day strong { font-size: 11px; }
}
/* --------- конец нового кода chat */

/* --------- новый код chat: лёгкие разделители и адаптивные строки списков */
.salary-entry-list { list-style: none; padding: 0; margin: 0; }
.salary-entry { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px 24px; padding: 14px 0; }
.salary-entry + .salary-entry { border-top: 1px solid #edf0f4; }
.salary-entry:last-child { padding-bottom: 0; }
.salary-entry-content { flex: 1; min-width: 0; }
.salary-entry-date { display: flex; align-items: baseline; gap: 7px; color: #526174; font-size: 12px; line-height: 1.5; }
.salary-entry-date i { color: #6b7d93; }
.salary-entry-comment { margin: 5px 0 0; font-size: 13px; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; color: #111827; }
.salary-entry-empty { color: #667085; }
.salary-entry-summary { display: flex; flex-direction: column; align-items: flex-end; gap: 7px; flex-shrink: 0; max-width: 50%; }
.salary-entry-amount { font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; text-align: right; }
.salary-entry-actions { display: flex; justify-content: flex-end; align-items: center; gap: 8px; flex-wrap: wrap; }
.salary-entry-actions .badge { font-size: 11px; padding: 4px 8px; }
.salary-forgive-button { padding: 3px 8px; font-size: 12px; }
.penalty-panel .salary-entry {
    display: grid;
    grid-template-columns: 102px minmax(0, 1fr) 84px minmax(115px, 18%) 102px;
    align-items: center;
    gap: 8px;
    padding: 9px 0;
}
.penalty-panel .salary-entry-content,
.penalty-panel .salary-entry-summary,
.penalty-panel .salary-entry-actions { display: contents; }
.penalty-panel .salary-entry-date { font-variant-numeric: tabular-nums; }
.penalty-panel .salary-entry-comment { margin: 0; }
.penalty-panel .salary-entry-amount { grid-area: 1 / 4; font-size: 13px; }
.penalty-panel .badge { grid-area: 1 / 3; justify-self: center; }
.penalty-panel .salary-forgive-button { grid-area: 1 / 5; justify-self: end; }
@media (max-width: 720px) {
    .penalty-panel .salary-entry { grid-template-columns: minmax(0, 1fr) auto; gap: 6px; }
    .penalty-panel .salary-entry-date { grid-area: 1 / 1; }
    .penalty-panel .salary-entry-amount { grid-area: 1 / 2; justify-self: end; }
    .penalty-panel .salary-entry-comment { grid-area: 2 / 1 / auto / -1; }
    .penalty-panel .badge { grid-area: 3 / 1; justify-self: start; }
    .penalty-panel .salary-forgive-button { grid-area: 3 / 2; }
}
@media (max-width: 575px) {
    .salary-entry { flex-wrap: wrap; gap: 8px; padding-top: 12px; padding-bottom: 12px; }
    .salary-entry-content { flex-basis: 100%; }
    .salary-entry-summary { flex-direction: row; align-items: center; justify-content: space-between; width: 100%; max-width: none; gap: 12px; }
    .salary-entry-amount { text-align: left; }
}
/* --------- конец нового кода chat */
</style>

