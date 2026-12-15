<!-- --------- новый код chat: страница начислений договора -->
<template>
    <!-- новый код chat: навигация и общий контейнер перенесены в AgreementSalaryPage -->
    <Teleport to="body" :disabled="!paymentsOpen">
    <div ref="salarySurface" :class="{ 'payments-modal': paymentsOpen }"
        :role="paymentsOpen ? 'dialog' : undefined" :aria-modal="paymentsOpen || undefined"
        :aria-labelledby="paymentsOpen ? 'payments-title' : undefined">
      <div class="payments-scroll">
        <header v-if="paymentsOpen" class="d-flex align-items-center gap-3 mb-3">
            <h1 id="payments-title" class="h5 mb-0 fw-semibold">
                {{ employeeRights.approve_payments ? 'Согласование зарплат' : 'Выплаты' }}
                <span v-if="selectedMonth" class="text-secondary fw-normal"> · {{ monthLabel(selectedMonth) }} · №{{ selectedMonth.ID }}</span>
            </h1>
            <button ref="closeButton" type="button" class="btn-close ms-auto" aria-label="Закрыть" @click="closePayments"></button>
        </header>

        <section class="salary-panel border rounded-3 bg-white mb-3" aria-label="Начисления за месяц">
            <div class="salary-toolbar">
                <div v-if="!paymentsOpen" class="salary-period">
                    <label for="salary-timesheet" class="form-label"><i class="bi bi-calendar3 text-primary me-2" aria-hidden="true"></i>Месячный табель</label>
                    <select id="salary-timesheet" v-model="selectedMonthID" class="form-select form-select-sm" :disabled="busy || !months.length" @change="getAccrualsHandler">
                        <option :value="null" disabled>Выберите табель</option>
                        <option v-for="month in months" :key="month.ID" :value="month.ID">
                            {{ monthLabel(month) }} · №{{ month.ID }}
                        </option>
                    </select>
                </div>
                <button v-if="!paymentsOpen" type="button" class="btn btn-sm btn-outline-primary" :disabled="busy || !selectedMonthID" @click="showApprovalHistory = true">
                    <i class="bi bi-clock-history me-1" aria-hidden="true"></i> История согласований
                </button>
                <button v-if="!paymentsOpen && selectedMonth && accruals.length" ref="openButton" type="button"
                    class="btn btn-primary btn-sm ms-auto" aria-haspopup="dialog" @click="paymentsOpen = true">
                    <i class="bi bi-check2-circle me-1" aria-hidden="true"></i>{{ employeeRights.approve_payments ? 'Согласовать зарплаты' : 'Выплаты' }}
                </button>
                <div v-if="paymentsOpen && accruals.length" class="salary-commands">
                    <div v-if="employeeRights.approve_payments"><label for="salary-approval-date" class="form-label">Дата согласования</label><input id="salary-approval-date" v-model="approvalDate" type="date" class="form-control form-control-sm" :disabled="busy"></div>
                    <button v-if="employeeRights.approve_payments && !selectionMode" class="btn btn-primary btn-sm" :disabled="busy" @click="startApprovalSelection">Изменить согласования</button>
                    <!-- новый код chat: общий сброс сохранений несогласованных сотрудников -->
                    <button v-if="!selectionMode" class="btn btn-outline-secondary btn-sm" :disabled="busy || !hasResettableDrafts" @click="resetAllPaymentDrafts">Сбросить сохранения</button>
                    <template v-else>
                        <!-- новый код chat: одна кнопка переключает выделение всех сотрудников -->
                        <button class="btn btn-outline-secondary btn-sm" :disabled="busy" @click="toggleAllApprovals">Выбрать</button>
                        <button class="btn btn-primary btn-sm" :disabled="busy || !selectionChanged || !approvalDate" @click="applySelectedApprovals">Применить</button>
                        <button class="btn btn-secondary btn-sm" :disabled="busy" @click="selectionMode = false">Отмена</button>
                    </template>
                </div>
            </div>
            <dl v-if="accruals.length" class="salary-summary">
                <div>
                    <dt>Согласовано</dt>
                    <dd>{{ approvedCount }} <span class="text-secondary fw-normal">из {{ accruals.length }}</span></dd>
                    <div class="salary-progress" aria-hidden="true"><div :style="{width: approvedCount / accruals.length * 100 + '%'}"></div></div>
                </div>
                <div><dt>Начислено</dt><dd>{{ formatMoney(totalKopecks) }}</dd></div>
                <div><dt>Итого</dt><dd :class="{'text-danger': totalPayableKopecks < 0}">{{ formatMoney(totalPayableKopecks) }}</dd></div>
                <div><dt>Выплата</dt><dd :class="paymentTotal.valid ? 'text-primary' : 'text-danger'">{{ paymentTotal.valid ? formatMoney(paymentTotal.amount) : 'Проверьте суммы' }}</dd></div>
            </dl>
            <details class="salary-help border-top">
                <summary><i class="bi bi-info-circle me-1" aria-hidden="true"></i> Как рассчитываются начисления</summary>
                <p>Часы по табелю ÷ часы в смене × ставка за смену для выбранного месяца. Пустая или некорректная ставка считается нулевой.</p>
                <p>При открытии страницы и смене табеля расчёт обновляется. Учитываются штрафы за выбранный месяц, все актуальные авансы и невозмещённые личные расходы по договору.</p>
                <p>Авансы и расходы могут повторяться в разных табелях. Остатки по табелям складывать нельзя.</p>
            </details>
        </section>

        <div v-if="errorMessage" class="alert alert-danger" role="alert">{{ errorMessage }}</div>
        <!-- новый код chat: одно временное уведомление поверх страницы справа снизу -->
        <Teleport to="body">
            <div v-if="successMessage" class="toast-container position-fixed bottom-0 end-0 p-3" style="z-index: 1090">
                <div class="toast show border-0" :class="toastError ? 'text-bg-danger' : 'text-bg-success'" :role="toastError ? 'alert' : 'status'" aria-live="polite" aria-atomic="true">
                    <div class="d-flex">
                        <div class="toast-body">{{ successMessage }}</div>
                        <button type="button" class="btn-close btn-close-white me-2 m-auto" aria-label="Закрыть уведомление" @click="showSuccess('')"></button>
                    </div>
                </div>
            </div>
        </Teleport>
        <div v-if="loading || calculating" class="text-secondary py-3" role="status">{{ calculating ? 'Рассчитываем начисления…' : 'Загружаем данные…' }}</div> <!-- новый код chat: сохранение не скрывает таблицу -->
        <div v-else-if="!months.length && !errorMessage" class="alert alert-info">У договора пока нет табелей. Сначала создайте месячный табель.</div>
        <div v-else-if="selectedMonthID && !accruals.length && !errorMessage" class="alert alert-info">В выбранном табеле нет сотрудников для начисления зарплаты.</div>


        <div v-if="!loading && !calculating && accruals.length" class="table-responsive salary-table-wrap" :aria-busy="actionPending"> <!-- новый код chat: обновляем существующую таблицу без повторного создания -->
            <!-- новый код chat: уменьшенные отступы ячеек и высота строк -->
            <table ref="salaryTable" class="table table-sm table-bordered table-hover align-middle salary-table"
                @mouseover="highlightColumn" @mouseleave="clearColumn">
                <!-- новый код chat: шапка следует за прокруткой до конца таблицы -->
                <thead ref="salaryHeader" class="table-light salary-sticky-header" :style="{transform: `translateY(${salaryHeaderOffset}px)`}">
                    <tr>
                        <!-- новый код chat: порядковый номер и согласование -->
<th v-if="selectionMode" class="salary-selection">Согл.</th><th class="salary-number">№</th><th scope="col">Сотрудник</th> <!-- новый код chat: компактные колонки согласования и номера -->
                        <th scope="col" class="text-end">Часы</th> <!-- новый код chat: сумма отработанных часов -->
                        <th scope="col" class="text-end">Ставка</th> <!-- новый код chat: сокращённый заголовок, официальная ставка убрана из таблицы -->
                        <th scope="col" class="text-end">Начислено</th>
                        <th scope="col" class="text-end">Расходы</th> <!-- новый код chat -->
                        <th scope="col" class="text-end">Авансы</th>
                        <th scope="col" class="text-end">Штрафы</th> <!-- новый код chat -->
                        <th scope="col" class="text-end">Вычет 13%</th> <!-- новый код chat: от официальной месячной зарплаты -->
                        <th scope="col" class="text-end">Алименты</th> <!-- новый код chat: справочная колонка -->
                        <th scope="col" class="text-end" title="Долг компании">Долг К.</th><th scope="col" class="text-end" title="Долг сотрудника">Долг С.</th> <!-- новый код chat: сокращённые заголовки долгов -->
                        <th scope="col" class="text-end">Премии</th> <!-- новый код chat -->
                        <th scope="col" class="text-end">Итого</th><th v-if="paymentsOpen" scope="col" class="salary-payment-heading">Выплата, ₽</th> <!-- новый код chat: компактная колонка выплаты -->
                        <!-- новый код chat: колонка даты расчёта удалена -->
                    </tr>
                </thead>
                <TransitionGroup tag="tbody" name="salary-row">
                    <!-- новый код chat: открытие подробностей мышью или клавиатурой -->
                    <tr v-for="(accrual, index) in sortedAccruals" :key="accrual.employee_card_id" class="salary-accrual-row" :class="{'salary-approved-row': accrual.approved}" :inert="accrual.pendingAction" :aria-busy="!!accrual.pendingAction" tabindex="0" aria-haspopup="dialog" :aria-label="`Подробности начисления: ${accrual.employee_name}`" @click="selectedAccrual = accrual" @keydown.enter.prevent="selectedAccrual = accrual" @keydown.space.prevent="selectedAccrual = accrual">
                        <!-- новый код chat: выбор без открытия окна -->
<td v-if="selectionMode" class="salary-selection" @click.stop @keydown.stop><input v-model="approvalSelection[accrual.employee_card_id]" type="checkbox" class="form-check-input" :aria-label="`Согласовать: ${accrual.employee_name}`" :disabled="busy"></td><td class="salary-number">{{ index + 1 }}</td> <!-- новый код chat: компактное согласование, номер по центру -->
<td :title="accrual.employee_name">{{ formatEmployeeName(accrual) }}</td> <!-- новый код chat: ФИО без ссылки, нажатие открывает подробности начисления -->
                        <td class="text-end">{{ String(accrual.total_hours ?? 0).replace('.', ',') }}</td> <!-- новый код chat: часы сотрудника из начисления без округления -->
                        <!-- новый код chat: красная ячейка при нулевой ставке -->
                        <td class="text-end text-nowrap" :class="{'salary-zero-rate': Number(accrual.salary_rate_kopecks) === 0, 'salary-edited-rate': accrual.shift_rate_edited}"
                            :title="accrual.shift_rate_edited ? 'Ставка изменена в этом месяце' : undefined">{{ formatMoney(accrual.salary_rate_kopecks) }}</td>
                        <td class="text-end text-nowrap fw-semibold">{{ formatMoney(accrual.amount_kopecks) }}</td>
                        <td class="text-end text-nowrap">{{ formatMoney(accrual.expenses_kopecks || 0) }}</td> <!-- новый код chat: прибавляем личные расходы -->
                        <td class="text-end text-nowrap">{{ formatMoney(accrual.advances_kopecks) }}</td>
                        <td class="text-end text-nowrap">{{ formatMoney(accrual.penalties_kopecks) }}</td> <!-- новый код chat -->
                        <td class="text-end text-nowrap">{{ formatMoney(accrual.deduction_kopecks || 0) }}</td> <!-- новый код chat -->
                        <!-- новый код chat: нулевое значение с подсветкой по отметке сотрудника -->
                        <td class="text-end text-nowrap" :class="{'salary-alimony-cell': accrual.has_alimony && !accrual.alimony_kopecks}" :title="accrual.has_alimony ? 'Сотрудник выплачивает алименты' : undefined">{{ formatMoney(accrual.alimony_kopecks || 0) }}</td> <!-- новый код chat: сохранённая сумма -->
                        <!-- --------- новый код chat: предварительная премия и долг с Bootstrap-подсказками -->
                        <td class="text-end"><span v-payment-tooltip="paymentPreview(accrual).debtTooltip" :class="{'text-danger':paymentPreview(accrual).shortfall > 0}" :tabindex="paymentPreview(accrual).shortfall > 0 ? 0 : undefined">{{ formatMoney(paymentPreview(accrual).debt) }}</span></td><td class="text-end">{{ formatMoney(accrual.employee_debt_kopecks || 0) }}</td>
                        <td class="text-end text-nowrap"><span v-payment-tooltip="paymentPreview(accrual).bonusTooltip" :class="{'text-success':paymentPreview(accrual).extra > 0}" :tabindex="paymentPreview(accrual).extra > 0 ? 0 : undefined">{{ formatMoney(paymentPreview(accrual).bonus) }}</span></td>
                        <!-- --------- конец нового кода chat -->
                        <td v-if="showApprovedPayment(accrual)" class="text-end text-nowrap fw-semibold text-primary"
                            tabindex="0" v-payment-tooltip="`Расчётная сумма (итого): ${formatMoney(accrual.payable_kopecks)}. К выплате: ${formatMoney(accrual.payment_kopecks)}`">
                            {{ formatMoney(accrual.payment_kopecks) }}
                        </td>
                        <td v-else class="text-end text-nowrap fw-semibold" :class="{'text-danger': accrual.payable_kopecks < 0}">{{ formatMoney(accrual.payable_kopecks) }}</td>
                        <!-- новый код chat: ввод выплаты в таблице, без открытия окна при работе с полем -->
                        <td v-if="paymentsOpen" class="text-end text-nowrap salary-payment-cell" @click.stop @keydown.stop>
                            <!-- новый код chat: сохранённая выплата заблокирована до сброса -->
                            <div class="salary-payment-group" :class="{ 'is-saved': accrual.has_draft && !accrual.approved, 'is-approved': accrual.approved }">
                                <MoneyInputComponent v-model="paymentAmounts[accrual.employee_card_id]" class="form-control salary-payment text-end" :class="{'is-invalid': paymentCents(paymentAmounts[accrual.employee_card_id]) === null}" :disabled="busy || accrual.approved || accrual.has_draft" :aria-label="`Выплата: ${accrual.employee_name}`" />
                                <span v-if="accrual.pendingAction" class="payment-action text-primary" role="status" title="Сохранение…">
                                    <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
                                    <span class="visually-hidden">Сохранение…</span>
                                </span>
                                <span v-else-if="accrual.approved || accrual.has_draft" class="payment-action payment-state"
                                    role="img" :aria-label="accrual.approved ? 'Согласовано' : 'Выплата сохранена'"
                                    :title="accrual.approved ? 'Согласовано' : 'Выплата сохранена'">
                                    <i class="bi" :class="accrual.approved ? 'bi-check2-all' : 'bi-check2'" aria-hidden="true"></i>
                                </span>
                                <button v-else type="button" class="payment-action payment-save"
                                    :disabled="busy || paymentCents(paymentAmounts[accrual.employee_card_id]) === null"
                                    :aria-label="`Сохранить выплату: ${accrual.employee_name}`" title="Сохранить выплату" @click="saveTablePayment(accrual)">
                                    <i class="bi bi-check2" aria-hidden="true"></i>
                                </button>
                                <!-- новый код chat: действия конкретного сотрудника без открытия окна -->
                                <button v-if="employeeRights.approve_payments || (accrual.has_draft && !accrual.approved)" v-payment-menu type="button" class="payment-action salary-payment-menu-button" :disabled="busy || accrual.pendingAction" :aria-label="`Действия с выплатой: ${accrual.employee_name}`" aria-expanded="false" @click="togglePaymentMenu"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="8" cy="3" r="1.5"/><circle cx="8" cy="8" r="1.5"/><circle cx="8" cy="13" r="1.5"/></svg></button> <!-- новый код chat: меню доступно и после согласования -->
                                <ul class="dropdown-menu dropdown-menu-end">
                                    <!-- новый код chat: сброс доступен только для сохранённой выплаты -->
                                    <li v-if="accrual.has_draft && !accrual.approved"><button type="button" class="dropdown-item" :disabled="busy" @click="saveTablePayment(accrual, true)">Сбросить сохранение</button></li> <!-- новый код chat: явное название сброса черновика -->
                                    <li v-if="employeeRights.approve_payments && !accrual.approved"><button type="button" class="dropdown-item" :disabled="busy || !approvalDate || paymentCents(paymentAmounts[accrual.employee_card_id]) === null" @click="approveTableEmployee(accrual)">Согласовать</button></li>
                                    <li v-else-if="employeeRights.approve_payments"><button type="button" class="dropdown-item" :disabled="busy" @click="cancelTableEmployee(accrual)">Сбросить согласование</button></li> <!-- новый код chat: отмена согласования прямо из строки -->
                                </ul>
                            </div>
                        </td>
                    </tr>
                </TransitionGroup>
                <!-- новый код chat: жирное начертание всей строки итогов, включая долги -->
                <tfoot class="table-light fw-bold">
                    <tr>
                        <th scope="row" :colspan="selectionMode ? 5 : 4">Итого по выбранному табелю</th> <!-- новый код chat: учтено удаление колонки смен -->
                        <td class="text-end text-nowrap fw-bold">{{ formatMoney(totalKopecks) }}</td>
                        <td class="text-end text-nowrap fw-bold">{{ formatMoney(totalExpensesKopecks) }}</td> <!-- новый код chat -->
                        <td class="text-end text-nowrap fw-bold">{{ formatMoney(totalAdvancesKopecks) }}</td>
                        <td class="text-end text-nowrap fw-bold">{{ formatMoney(totalPenaltiesKopecks) }}</td> <!-- новый код chat -->
                        <td class="text-end text-nowrap fw-bold">{{ formatMoney(totalDeductionKopecks) }}</td> <!-- новый код chat: сумма вычетов -->
                        <td class="text-end text-nowrap fw-bold">{{ formatMoney(totalAlimonyKopecks) }}</td> <!-- новый код chat: итог алиментов -->
                        <td class="text-end">{{ formatMoney(totalCompanyDebtKopecks) }}</td><td class="text-end">{{ formatMoney(totalEmployeeDebtKopecks) }}</td> <!-- новый код chat -->
                        <td class="text-end text-nowrap fw-bold">{{ formatMoney(totalBonusesKopecks) }}</td> <!-- новый код chat -->
                        <td class="text-end text-nowrap fw-bold" :class="{'text-danger': totalPayableKopecks < 0}">{{ formatMoney(totalPayableKopecks) }}</td><td v-if="paymentsOpen" class="text-end fw-bold">{{ paymentTotal.valid ? formatMoney(paymentTotal.amount) : 'Проверьте суммы' }}</td> <!-- новый код chat -->
                    </tr>
                </tfoot>
            </table>
        </div>
        <!-- --------- конец нового кода chat -->
        <!-- новый код chat: история согласований отдельным модальным окном -->
        <SalaryApprovalHistoryComponent v-if="showApprovalHistory && selectedMonth" :allow-cancel="paymentsOpen" :agreement-id="route.params.id" :month-id="selectedMonthID" :month-label="monthLabel(selectedMonth)" @close="showApprovalHistory = false" @updated="applyHistoryResponse" />
        <!-- новый код chat: отдельное окно календаря и удержаний сотрудника -->
        <SalaryAccrualDetailComponent v-if="selectedAccrual && selectedMonth" :agreement-id="route.params.id" :month="calculationMonth || selectedMonth" :accrual="selectedAccrual" :approved="!!selectedAccrual.approved" :payment-amount="paymentAmounts[selectedAccrual.employee_card_id]" :busy="busy" :action-error="errorMessage" @close="selectedAccrual = null" @changed="refreshAfterPenalty"
            :rows="availableRows" @select="selectedAccrual = $event" />
      </div>
    </div>
    </Teleport>
</template>
<!-- --------- конец нового кода chat -->

<script setup>
// --------- новый код chat: автоматический пересчёт при открытии и выборе табеля
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'; // новый код chat: закрепление шапки
import MoneyInputComponent from '../../MoneyInputComponent.vue'; // новый код chat: общее денежное поле
import { useRoute, useRouter } from 'vue-router';
import api from '../../../api';
import { employeeRights } from '../../../utils/agreementAccess';
import { rememberSalaryMonth, restoreSalaryMonth } from '../../../utils/salaryMonthStorage'; // новый код chat: отдельный выбранный месяц начислений
import SalaryAccrualDetailComponent from './SalaryAccrualDetailComponent.vue'; // новый код chat: подробности начисления
import SalaryApprovalHistoryComponent from './SalaryApprovalHistoryComponent.vue'; // новый код chat: история по месяцу
import { Tooltip, Dropdown } from 'bootstrap/dist/js/bootstrap.bundle.min.js'; // новый код chat: подсказки и меню выплаты

// --------- новый код chat: меню не обрезается прокручиваемой таблицей
const paymentMenuButtons = new Set(); // новый код chat: отслеживание меню строк
const vPaymentMenu = {
    mounted: element => { paymentMenuButtons.add(element); Dropdown.getOrCreateInstance(element, {boundary:'viewport', popperConfig:config => ({...config,strategy:'fixed'})}); },
    beforeUnmount: element => { paymentMenuButtons.delete(element); Dropdown.getInstance(element)?.dispose(); },
};
const togglePaymentMenu = event => Dropdown.getInstance(event.currentTarget)?.toggle();
// новый код chat: capture обрабатывает и клики в ячейках с @click.stop
const closePaymentMenusOutside = event => {
    for (const button of paymentMenuButtons) {
        const menu = button.nextElementSibling;
        if (!button.contains(event.target) && !menu?.contains(event.target)) Dropdown.getInstance(button)?.hide();
    }
};
// --------- конец нового кода chat

// --------- новый код chat: Bootstrap Tooltip с обновлением и очисткой
const paymentTooltips = new WeakMap();
const updatePaymentTooltip = (element, binding) => {
    const instance = paymentTooltips.get(element);
    if (!binding.value) { instance?.dispose(); paymentTooltips.delete(element); return; }
    if (!instance) paymentTooltips.set(element, new Tooltip(element, {title:binding.value, container:'body', trigger:'hover focus', animation:false}));
    else if (binding.value !== binding.oldValue) instance.setContent({'.tooltip-inner':binding.value});
};
const vPaymentTooltip = {mounted:updatePaymentTooltip, updated:updatePaymentTooltip, beforeUnmount:element => { paymentTooltips.get(element)?.dispose(); paymentTooltips.delete(element); }};
// --------- конец нового кода chat

const route = useRoute();
const router = useRouter();
const paymentsOpen = ref(false);
const salarySurface = ref(null), openButton = ref(null), closeButton = ref(null);

function closePayments() {
    for (const button of paymentMenuButtons) Dropdown.getInstance(button)?.hide();
    selectionMode.value = false;
    paymentsOpen.value = false;
    if (route.name === 'agreement-salary-payments') {
        router.replace({ name: 'agreement-salary-accruals', params: { id: route.params.id } });
    }
}
function handlePaymentEscape(event) {
    if (event.key !== 'Escape' || event.defaultPrevented || selectedAccrual.value || showApprovalHistory.value) return;
    if (salarySurface.value?.querySelector('.dropdown-menu.show')) {
        for (const button of paymentMenuButtons) Dropdown.getInstance(button)?.hide();
        return;
    }
    closePayments();
}
const months = ref([]);
const selectedMonthID = ref(null);
const calculationMonth = ref(null); // новый код chat: календарный месяц снимка
const accruals = ref([]);
const approvedCount = computed(() => accruals.value.filter(row => row.approved).length);
const selectedAccrual = ref(null); // новый код chat: сотрудник открытого окна
const showApprovalHistory = ref(false); // новый код chat
const selectedMonth = computed(() => months.value.find(month => Number(month.ID) === Number(selectedMonthID.value))); // новый код chat: месяц календаря
// --------- новый код chat: выплаты и сохранённое согласование
const approved = ref(false), approvalID = ref(null), approvalDate = ref(new Date().toLocaleDateString('sv-SE', {timeZone:'Europe/Moscow'}));
const revision = ref(''), paymentAmounts = ref({});
const totalCompanyDebtKopecks = ref(0), totalEmployeeDebtKopecks = ref(0);
// --------- новый код chat: выбор и порядок сотрудников
const selectionMode = ref(false), approvalSelection = ref({});
watch(() => employeeRights.value.approve_payments, allowed => {
    if (!allowed) selectionMode.value = false;
});
// Показываем результат действия сразу, сохраняя исходную строку до ответа.
const pendingRows = ref(new Map());
let salaryQueue = Promise.resolve();
const sortedAccruals = computed(() => {
    const rows = accruals.value.map(row => {
        const pending = pendingRows.value.get(row.employee_card_id);
        return pending ? { ...row, ...pending.changes, pendingAction: true } : row;
    });
    return rows.sort((a, b) => {
        if (!!a.approved !== !!b.approved) return a.approved ? 1 : -1;
        return a.employee_name.localeCompare(b.employee_name, 'ru') || a.employee_card_id - b.employee_card_id;
    });
});
const availableRows = computed(() => sortedAccruals.value.filter(row => !row.pendingAction));
const selectionChanged = computed(() => accruals.value.some(row => !!approvalSelection.value[row.employee_card_id] !== !!row.approved));
const hasResettableDrafts = computed(() => accruals.value.some(row => row.has_draft && !row.approved)); // новый код chat: доступность общего сброса
const startApprovalSelection = () => { approvalSelection.value = Object.fromEntries(accruals.value.map(row => [row.employee_card_id,!!row.approved])); selectionMode.value = true; };
// новый код chat: при частичном выборе отмечаем всех, при полном — снимаем все отметки
const toggleAllApprovals = () => {
    const value = !accruals.value.every(row => !!approvalSelection.value[row.employee_card_id]);
    approvalSelection.value = Object.fromEntries(accruals.value.map(row => [row.employee_card_id,value]));
};
// --------- конец нового кода chat
const centsText = cents => { const value = BigInt(cents); return `${value / 100n}.${String(value % 100n).padStart(2,'0')}`; };
const paymentCents = value => {
    const text = String(value ?? '').trim().replace(',', '.');
    if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
    const [whole, fraction = ''] = text.split('.');
    const amount = BigInt(whole) * 100n + BigInt(fraction.padEnd(2,'0'));
    return amount <= 9007199254740991n ? amount : null;
};
const paymentTotal = computed(() => {
    let amount = 0n;
    for (const row of accruals.value) { const value = paymentCents(paymentAmounts.value[row.employee_card_id]); if (value === null) return {valid:false,amount:0}; amount += value; }
    return {valid:amount <= 9007199254740991n,amount:Number(amount)};
});
// --------- конец нового кода chat
const totalKopecks = ref(0);
const totalBonusesKopecks = ref(0); // новый код chat
const totalExpensesKopecks = ref(0); // новый код chat
const totalDeductionKopecks = ref(0); // новый код chat: общий вычет 13%
const totalAlimonyKopecks = computed(() => accruals.value.reduce((sum,row) => sum + Number(row.alimony_kopecks || 0),0)); // новый код chat
const totalPenaltiesKopecks = ref(0); // новый код chat: штрафы за месяц
const totalAdvancesKopecks = ref(0); // новый код chat: сумма авансов
const totalPayableKopecks = ref(0); // новый код chat: остаток к выплате
const loading = ref(false);
const actionPending = ref(false); // новый код chat: фоновое сохранение без скрытия таблицы
const calculating = ref(false);
const errorMessage = ref('');
const successMessage = ref('');
// --------- новый код chat: новое уведомление заменяет предыдущее, включая одинаковый текст
let successTimer;
const toastError = ref(false);
const showSuccess = (message, failed = false) => {
    if (!failed && message && toastError.value && successMessage.value) return;
    toastError.value = failed;
    clearTimeout(successTimer);
    successMessage.value = message;
    if (message) successTimer = setTimeout(() => { successMessage.value = ''; }, 3000); // новый код chat: уведомление на 3 секунды
};
// --------- конец нового кода chat
const busy = computed(() => loading.value || calculating.value || actionPending.value); // новый код chat: блокируем повторные действия во время сохранения
let requestVersion = 0;

const formatMoney = (kopecks) => (Number(kopecks) / 100).toLocaleString('ru-RU', {style: 'currency', currency: 'RUB'});
// --------- новый код chat: меняется только отображение, исходный расчёт не затрагивается
// В окне согласования расчёт и выплата уже показаны в отдельных колонках.
const showApprovedPayment = row => !paymentsOpen.value && row.approved && row.payment_kopecks != null
    && Number(row.payment_kopecks) !== Number(row.payable_kopecks);
const paymentPreview = row => {
    const entered = paymentCents(paymentAmounts.value[row.employee_card_id]);
    const base = BigInt(Math.max(0, row.payable_kopecks));
    const delta = entered === null ? 0n : entered - base;
    const extra = delta > 0n ? delta : 0n, shortfall = delta < 0n ? -delta : 0n;
    const bonus = BigInt(row.bonuses_kopecks || 0) + extra;
    const debt = BigInt(row.company_debt_kopecks || 0) - shortfall;
    return {
        extra, shortfall, bonus, debt,
        bonusTooltip:extra > 0n ? `Назначенная премия: ${formatMoney(row.bonuses_kopecks || 0)} + разница по выплате: ${formatMoney(extra)} = ${formatMoney(bonus)}` : '',
        debtTooltip:shortfall > 0n ? `Долг компании в расчёте: ${formatMoney(row.company_debt_kopecks || 0)} − недоплата: ${formatMoney(shortfall)} = ${formatMoney(debt)}. Новый долг при согласовании: ${formatMoney(shortfall)}.` : '',
    };
};
// --------- конец нового кода chat
// --------- новый код chat: сокращённое отображение ФИО сотрудника
const formatEmployeeName = (accrual) => {
    const parts = (accrual.employee_name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return `Сотрудник №${accrual.employee_card_id}`;
    return [parts[0], ...parts.slice(1).map(part => `${part[0].toLocaleUpperCase('ru-RU')}.`)].join(' ');
};
// --------- конец нового кода chat
const monthLabel = (month) => new Date(month.year, month.month - 1, 1).toLocaleDateString('ru-RU', {month: 'long', year: 'numeric'});
const requestError = (err) => typeof err.response?.data === 'string' ? err.response.data.trim() : 'Не удалось выполнить запрос. Попробуйте ещё раз.';

const clearAccruals = () => {
    pendingRows.value.clear();
    selectedAccrual.value = null; // новый код chat: закрытие карточки при смене табеля или договора
    showApprovalHistory.value = false; // новый код chat: история принадлежит выбранному табелю
    accruals.value = [];
    calculationMonth.value = null; // новый код chat
    approved.value = false; approvalID.value = null; revision.value = ''; paymentAmounts.value = {}; selectionMode.value = false; // новый код chat
    totalCompanyDebtKopecks.value = 0; totalEmployeeDebtKopecks.value = 0; // новый код chat
    totalKopecks.value = 0;
    totalBonusesKopecks.value = 0; // новый код chat
    totalExpensesKopecks.value = 0; // новый код chat
    totalDeductionKopecks.value = 0; // новый код chat
    totalPenaltiesKopecks.value = 0; // новый код chat
    totalAdvancesKopecks.value = 0; // новый код chat
    totalPayableKopecks.value = 0; // новый код chat
};

const applyResponse = (data) => {
    accruals.value = data.accruals || [];
    calculationMonth.value = data.calendar_month ? {ID:selectedMonthID.value,month:data.calendar_month,year:data.calendar_year} : null; // новый код chat
    // --------- новый код chat: восстановление согласованной или расчётной выплаты
    approved.value = !!data.approved; approvalID.value = data.approval_id || null; revision.value = data.revision || '';
    if (data.approval_date) approvalDate.value = data.approval_date;
    totalCompanyDebtKopecks.value = data.total_company_debt_kopecks || 0;
    totalEmployeeDebtKopecks.value = data.total_employee_debt_kopecks || 0;
    paymentAmounts.value = Object.fromEntries(accruals.value.map(row => [row.employee_card_id,centsText(row.payment_kopecks ?? Math.max(0,row.payable_kopecks))]));
    // новый код chat: обновляем открытое окно и сообщаем о сбросе черновика
    if (selectedAccrual.value) selectedAccrual.value = accruals.value.find(row => row.employee_card_id === selectedAccrual.value.employee_card_id) || null;
    selectionMode.value = false;
    pendingSelectionRequest = null; // новый код chat: завершённый запрос больше не повторяем
    if (accruals.value.some(row => row.draft_reset)) showSuccess('Исходные данные изменились: черновики затронутых сотрудников сброшены к расчётным суммам.'); // новый код chat: временное уведомление
    // --------- конец нового кода chat
    totalKopecks.value = data.total_kopecks || 0;
    totalBonusesKopecks.value = data.total_bonuses_kopecks || 0; // новый код chat
    totalExpensesKopecks.value = data.total_expenses_kopecks || 0; // новый код chat
    totalDeductionKopecks.value = data.total_deduction_kopecks || 0; // новый код chat
    totalPenaltiesKopecks.value = data.total_penalties_kopecks || 0; // новый код chat
    totalAdvancesKopecks.value = data.total_advances_kopecks || 0; // новый код chat
    totalPayableKopecks.value = data.total_payable_kopecks || 0; // новый код chat
};

const getAccrualsHandler = async() => {
    rememberSalaryMonth(route.params.id, 'accruals', selectedMonthID.value); // новый код chat: сохраняем выбор месяца
    const version = ++requestVersion;
    clearAccruals();
    errorMessage.value = '';
    showSuccess(''); // новый код chat: очищаем уведомление и таймер
    if (!selectedMonthID.value) return;
    loading.value = true;
    calculating.value = true; // новый код chat: пересчёт при загрузке табеля
    try {
        await salaryQueue;
        if (version !== requestVersion) return;
        const res = await api.post(`/agreements/${route.params.id}/timesheetmonth/${selectedMonthID.value}/accruals/calculate`); // новый код chat: сохранить актуальный расчёт
        if (version === requestVersion) applyResponse(res.data);
    } catch (err) {
        if (version === requestVersion) errorMessage.value = requestError(err);
    } finally {
        if (version === requestVersion) { loading.value = false; calculating.value = false; } // новый код chat: завершение автоматического расчёта
    }
};

// --------- новый код chat: обновляем суммы, сохраняя открытое окно сотрудника
const refreshAfterPenalty = async() => {
    const version = ++requestVersion;
    errorMessage.value = '';
    try {
        await salaryQueue;
        if (version !== requestVersion) return;
        const res = await api.post(`/agreements/${route.params.id}/timesheetmonth/${selectedMonthID.value}/accruals/calculate`);
        if (version !== requestVersion) return;
        applyResponse(res.data);
        if (selectedAccrual.value) selectedAccrual.value = accruals.value.find(row => row.employee_card_id === selectedAccrual.value.employee_card_id) || null;
    } catch (err) {
        if (version === requestVersion) errorMessage.value = 'Не удалось обновить начисления. ' + requestError(err); // новый код chat: обновление также используется после конфликта черновика
    }
};
// --------- конец нового кода chat

const getMonthsHandler = async() => {
    const version = ++requestVersion;
    selectedAccrual.value = null;
    showApprovalHistory.value = false;
    months.value = [];
    selectedMonthID.value = null;
    clearAccruals();
    errorMessage.value = '';
    showSuccess(''); // новый код chat: очищаем уведомление и таймер
    calculating.value = false;
    loading.value = true;
    try {
        const res = await api.get(`/agreements/${route.params.id}/timesheetmonth`);
        if (version !== requestVersion) return;
        months.value = (res.data || []).sort((a, b) => b.year - a.year || b.month - a.month || b.ID - a.ID);
        if (route.name === 'agreement-salary-payments') {
            const month = months.value.find(item => String(item.ID) === route.params.monthId);
            if (!month) {
                errorMessage.value = 'Табель не найден в этом договоре.';
                return;
            }
            selectedMonthID.value = month.ID;
        } else {
            selectedMonthID.value = restoreSalaryMonth(route.params.id, 'accruals', months.value);
        }
        loading.value = false;
        if (selectedMonthID.value) await getAccrualsHandler();
    } catch (err) {
        if (version === requestVersion) errorMessage.value = requestError(err);
    } finally {
        if (version === requestVersion) loading.value = false;
    }
};

// --------- новый код chat: сохранение черновика и атомарное изменение согласований
const runSalaryAction = async(path,body,message) => {
    if (busy.value) return;
    const version = ++requestVersion;
    actionPending.value = true; errorMessage.value = ''; // новый код chat: данные остаются на экране до ответа
    for (const button of paymentMenuButtons) Dropdown.getInstance(button)?.hide(); // новый код chat: закрываем меню без удаления таблицы
    try {
        await salaryQueue;
        if (version !== requestVersion) return;
        const res = await api.post(`/agreements/${route.params.id}/timesheetmonth/${selectedMonthID.value}/${path}`,body);
        if (version === requestVersion) { applyResponse(res.data); if (!(res.data.accruals || []).some(row => row.draft_reset)) showSuccess(message); } // новый код chat: заменяем уведомление и запускаем таймер заново
    } catch (err) { if (version === requestVersion) errorMessage.value = requestError(err); }
    finally { actionPending.value = false; } // новый код chat: возвращаем доступность действий
};
const selectionEntry = (row,approved,amount) => ({employee_card_id:row.employee_card_id,approved,approval_id:row.approval_id || 0,revision:row.revision || '',amount:amount ?? paymentAmounts.value[row.employee_card_id]});
// новый код chat: одинаковый повтор после сетевой ошибки использует прежний ключ
let pendingSelectionRequest = null;
const submitApprovals = employees => {
    const body = {date:approvalDate.value,employees};
    const signature = JSON.stringify({agreement:route.params.id,month:selectedMonthID.value,...body});
    if (!pendingSelectionRequest || pendingSelectionRequest.signature !== signature) pendingSelectionRequest = {signature,key:crypto.randomUUID()};
    return runSalaryAction('employee-approvals',{...body,request_key:pendingSelectionRequest.key},'Согласования обновлены.');
};
// Сервер возвращает весь табель. Обновляем только сотрудника из запроса.
let actionOrder = 0;
const saveTablePayment = (row, reset = false) => {
    const amount = reset ? '' : paymentAmounts.value[row.employee_card_id];
    if (row.approved || (reset ? !row.has_draft : row.has_draft || paymentCents(amount) === null)) return;
    const body = { employee_card_id: row.employee_card_id, revision: row.revision, amount, reset };
    queueTableAction(row, 'payment-draft', body, { has_draft: !reset },
        reset ? 'Выплата возвращена к расчётной сумме.' : 'Выплата сохранена.');
};
const changeTableApproval = (row, approved) => {
    const id = row.employee_card_id;
    if (!employeeRights.value.approve_payments) return;
    if (approved && (!approvalDate.value || paymentCents(paymentAmounts.value[id]) === null)) return;
    const body = { date: approvalDate.value, employees: [selectionEntry(row, approved)], request_key: crypto.randomUUID() };
    queueTableAction(row, 'employee-approvals', body, { approved },
        approved ? 'Выплата согласована.' : 'Согласование отменено.');
};
const queueTableAction = (row, path, body, changes, message) => {
    const id = row.employee_card_id;
    if (busy.value || pendingRows.value.has(id)) return;
    const url = `/agreements/${route.params.id}/timesheetmonth/${selectedMonthID.value}/${path}`;
    const order = ++actionOrder;
    pendingRows.value.set(id, { changes, order });
    for (const button of paymentMenuButtons) Dropdown.getInstance(button)?.hide();
    const isCurrent = () => pendingRows.value.get(id)?.order === order;
    salaryQueue = salaryQueue.then(async () => {
        try {
            const { data } = await api.post(url, body);
            if (!isCurrent()) return;
            const updated = data.accruals?.find(item => item.employee_card_id === id);
            if (!updated || Object.entries(changes).some(([key, value]) => !!updated[key] !== value)) throw new Error();
            const index = accruals.value.findIndex(item => item.employee_card_id === id);
            if (index < 0) return;
            updated.shift_rate_edited = accruals.value[index].shift_rate_edited;
            accruals.value[index] = updated;
            paymentAmounts.value[id] = centsText(updated.payment_kopecks ?? Math.max(0, updated.payable_kopecks));
            showSuccess(message);
        } catch (error) {
            if (isCurrent()) showSuccess(`Не удалось сохранить данные: ${row.employee_name}. ${requestError(error)}`, true);
        } finally {
            if (isCurrent()) pendingRows.value.delete(id);
        }
    });
};
const approveTableEmployee = row => changeTableApproval(row, true);
// новый код chat: отмена из истории обновляет таблицу без перезагрузки
const applyHistoryResponse = data => {
    applyResponse(data);
    showSuccess('Согласование отменено.');
};
// новый код chat: обновление таблицы без перезагрузки после общего сброса
const resetAllPaymentDrafts = () => {
    if (busy.value || !hasResettableDrafts.value) return;
    // новый код chat: защита от случайного общего сброса сохранённых выплат
    if (!window.confirm('Сбросить все сохранённые выплаты несогласованных сотрудников выбранного табеля? Вручную сохранённые суммы будут заменены расчётными. Согласованные выплаты останутся без изменений.')) return;
    return runSalaryAction('payment-draft',{reset_all:true},'Сохранения несогласованных сотрудников сброшены.');
};
// новый код chat: тот же процесс отмены согласования для меню таблицы
const cancelTableEmployee = row => changeTableApproval(row, false);
const applySelectedApprovals = () => submitApprovals(accruals.value.map(row => selectionEntry(row,!!approvalSelection.value[row.employee_card_id])));
// --------- конец нового кода chat
// Старые ссылки открывают окно поверх начислений выбранного табеля.
watch([() => route.params.id, () => route.params.monthId], () => {
    paymentsOpen.value = route.name === 'agreement-salary-payments';
    getMonthsHandler();
}, { immediate: true });
// --------- новый код chat: закрепление заголовков с сохранением горизонтальной прокрутки
const salaryTable = ref(null), salaryHeader = ref(null), salaryHeaderOffset = ref(0);
// Индекс ячейки учитывает дополнительную колонку выбора согласований.
let highlightedHeader = null;
function clearColumn() {
    highlightedHeader?.classList.remove('column-hover');
    highlightedHeader = null;
}
function highlightColumn(event) {
    const cell = event.target.closest('tbody td');
    const header = cell ? salaryHeader.value.rows[0].cells[cell.cellIndex] : null;
    if (header === highlightedHeader) return;
    clearColumn();
    highlightedHeader = header;
    header?.classList.add('column-hover');
}
watch(selectionMode, clearColumn);
let salaryHeaderFrame = 0, salaryHeaderObserver;
const updateSalaryHeader = () => {
    salaryHeaderFrame = 0;
    if (!salaryTable.value || !salaryHeader.value) { salaryHeaderOffset.value = 0; return; }
    const rect = salaryTable.value.getBoundingClientRect();
    const scrollTopEdge = paymentsOpen.value ? salarySurface.value.getBoundingClientRect().top : 0;
    salaryHeaderOffset.value = Math.max(0, Math.min(scrollTopEdge - rect.top, rect.height - salaryHeader.value.offsetHeight));
};
const scheduleSalaryHeader = () => {
    if (!salaryHeaderFrame) salaryHeaderFrame = requestAnimationFrame(updateSalaryHeader);
};
watch([salaryTable, salaryHeader], () => {
    salaryHeaderObserver?.disconnect();
    if (salaryTable.value) salaryHeaderObserver?.observe(salaryTable.value);
    if (salaryHeader.value) salaryHeaderObserver?.observe(salaryHeader.value);
    scheduleSalaryHeader();
}, {flush:'post'});
watch(paymentsOpen, (open, previous, onCleanup) => {
    if (open) {
        const app = document.getElementById('app');
        const wasInert = app?.inert;
        if (app) app.inert = true;
        document.addEventListener('keydown', handlePaymentEscape);
        onCleanup(() => {
            if (app) app.inert = wasInert;
            document.removeEventListener('keydown', handlePaymentEscape);
        });
    }
    nextTick(() => {
        if (open) closeButton.value?.focus({ preventScroll: true });
        else if (previous) openButton.value?.focus({ preventScroll: true });
        scheduleSalaryHeader();
    });
}, { immediate: true, flush: 'post' });
onMounted(() => {
    document.addEventListener('click', closePaymentMenusOutside, true); // новый код chat
    window.addEventListener('scroll', scheduleSalaryHeader, {capture:true, passive:true});
    window.addEventListener('resize', scheduleSalaryHeader);
    salaryHeaderObserver = new ResizeObserver(scheduleSalaryHeader);
    if (salaryTable.value) salaryHeaderObserver.observe(salaryTable.value);
    if (salaryHeader.value) salaryHeaderObserver.observe(salaryHeader.value);
    scheduleSalaryHeader();
});
onBeforeUnmount(() => {
    pendingRows.value.clear();
    clearTimeout(successTimer); // новый код chat: очищаем таймер при уходе со страницы
    document.removeEventListener('click', closePaymentMenusOutside, true); // новый код chat
    requestVersion++;
    window.removeEventListener('scroll', scheduleSalaryHeader, true);
    window.removeEventListener('resize', scheduleSalaryHeader);
    salaryHeaderObserver?.disconnect();
    if (salaryHeaderFrame) cancelAnimationFrame(salaryHeaderFrame);
});
// --------- конец нового кода chat
// --------- конец нового кода chat
</script>

<style scoped>
:global(body:has(.payments-modal)) { overflow: hidden; }
.payments-modal {
    position: fixed;
    inset: clamp(6px, 1vw, 16px);
    border-radius: 14px;
    box-shadow: 0 12px 40px rgb(0 0 0 / 18%), 0 0 0 100vmax rgb(0 0 0 / 50%);
    z-index: 1040;
    overflow: hidden;
    background: var(--bs-body-bg);
    font-size: 14px;
}
.payments-modal > .payments-scroll {
    height: 100%;
    overflow: auto;
    overscroll-behavior: contain;
    padding: clamp(10px, 1.5vw, 24px);
}
/* --------- новый код chat: доступные для открытия строки начислений */
.salary-accrual-row { cursor: pointer; }
.salary-row-move { transition: transform .42s cubic-bezier(.22,.75,.3,1); }
.salary-accrual-row > td, .salary-accrual-row .salary-payment { transition: background-color .32s ease; }
.salary-accrual-row[aria-busy="true"] { position: relative; z-index: 1; }
@media (prefers-reduced-motion: reduce) {
    .salary-row-move, .salary-accrual-row > td, .salary-accrual-row .salary-payment { transition: none; }
}
.salary-approved-row { --bs-table-bg: #e7f4e8; --bs-table-hover-bg: #dceedd; } /* новый код chat: согласованные строки */
/* новый код chat: нулевая ставка выделена и в согласованных строках, и при наведении */
.salary-table td.salary-zero-rate { --bs-table-bg: #f8d7da; --bs-table-hover-bg: #f1c5c9; }
.salary-table td.salary-edited-rate { --bs-table-bg: #e2efff; --bs-table-hover-bg: #d3e6ff; }
/* новый код chat: подсветка алиментов сохраняется в согласованных строках */
.salary-table td.salary-alimony-cell { --bs-table-bg: #f8d7da; --bs-table-hover-bg: #f1c5c9; }
.salary-accrual-row:focus-visible { outline: 2px solid var(--bs-primary); outline-offset: -2px; }
/* --------- конец нового кода chat */
/* --------- новый код chat: компактная таблица с округлённой рамкой */
.salary-panel { font-size: 13px; }
.salary-toolbar, .salary-commands {
    display: flex;
    align-items: flex-end;
    flex-wrap: wrap;
    gap: 8px;
}
.salary-toolbar { padding: 12px 16px; }
.salary-period { flex: 0 1 235px; }
.salary-commands { margin-left: auto; }
.salary-toolbar .form-label { margin-bottom: 4px; font-weight: 500; }
.salary-toolbar :is(.btn, .form-control, .form-select) { font-size: 13px; min-height: 32px; }
.salary-summary {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    margin: 0;
    padding: 12px 0;
    background: var(--bs-tertiary-bg);
    border-top: 1px solid var(--bs-border-color);
    font-variant-numeric: tabular-nums;
}
.salary-summary > div { padding: 0 16px; }
.salary-summary > div + div { border-left: 1px solid var(--bs-border-color); }
.salary-summary dt { color: var(--bs-secondary); font-weight: 400; }
.salary-summary dd { margin: 2px 0 0; font-size: 18px; font-weight: 600; overflow-wrap: anywhere; }
.salary-summary dd span { font-size: 14px; }
.salary-progress { max-width: 160px; height: 4px; background: #dfe5ec; border-radius: 4px; }
.salary-progress > div { height: 100%; background: var(--bs-success); border-radius: inherit; }
.salary-help { padding: 8px 16px; color: var(--bs-secondary); }
.salary-help summary { width: fit-content; color: var(--bs-primary); list-style: none; }
.salary-help summary::after { content: '⌄'; margin-left: 6px; }
.salary-help[open] summary::after { content: '⌃'; }
.salary-help p { margin: 6px 0 0; }
@media (max-width: 1100px) {
    .salary-commands { margin-left: 0; }
}
@media (max-width: 840px) {
    .salary-summary { grid-template-columns: repeat(2, minmax(0, 1fr)); row-gap: 12px; }
    .salary-summary > div:nth-child(3) { border-left: 0; }
    .salary-summary dd { font-size: 16px; }
}
@media (max-width: 575px) {
    .salary-period, .salary-commands, .salary-commands > div { flex-basis: 100%; }
    .salary-toolbar .btn { flex: 1 1 auto; }
    .salary-summary > div { padding: 0 10px; }
}
.salary-table-wrap { border: 1px solid var(--bs-border-color); border-radius: 8px; overflow: auto; }
.salary-table { font-size: 13px; margin-bottom: 0; font-variant-numeric: tabular-nums; --bs-table-border-color: #e5eaf0; }
.salary-table .salary-sticky-header th { padding-block: 9px; font-weight: 600; color: #43526a; vertical-align: middle; }
.salary-table tbody td { height: 33px; white-space: nowrap; }
.salary-table tbody .salary-number { color: var(--bs-secondary); }
.salary-table .salary-payment-heading { text-align: center; }
.salary-table tfoot > tr > * { padding-block: 10px; background: #f1f5fa; border-bottom: 0; }
/* новый код chat: непрозрачная шапка поверх строк без дополнительной толстой рамки */
.salary-sticky-header { position: relative; z-index: 5; background: #f8f9fa; }
.salary-sticky-header th { background: #f8f9fa; }
.salary-sticky-header th.column-hover { background-color: #e2e6ea; }
.salary-table th { white-space: normal; min-width: 65px; }
/* --------- новый код chat: узкий номер и отметка черновика в углу выплаты */
.salary-table .salary-number { width: 32px; min-width: 32px; text-align: center; white-space: nowrap; }
/* новый код chat: минимальная ширина согласования по содержимому */
.salary-table .salary-selection { width: 1%; min-width: 0; padding: 3px 2px; text-align: center; white-space: nowrap; }
.salary-payment-cell { position: relative; }
.salary-table .salary-payment-heading, .salary-table .salary-payment-cell { width: 169px; min-width: 169px; } /* новый код chat: колонка выплаты уменьшена на 15 px */
.salary-table td.salary-payment-cell { padding: 0 2px; } /* новый код chat: минимальные боковые отступы группы ввода */
/* --------- конец нового кода chat */
.salary-table th, .salary-table td { padding: 3px 4px; }
.salary-table > thead > tr:first-child { border-top: 0; }
.salary-table > tfoot > tr:last-child { border-bottom: 0; }
.salary-table > :not(caption) > tr > :first-child { border-left: 0; }
.salary-table > :not(caption) > tr > :last-child { border-right: 0; }
/* Выплата: единое поле с действиями и состоянием сохранения. */
.salary-payment-group {
    display: flex;
    align-items: center;
    gap: 2px;
    min-width: 165px;
    padding: 1px;
    border: 1px solid #dce3ed;
    border-radius: 6px;
    background: #fff;
    transition: background-color .25s, border-color .15s;
}
.salary-payment-group.is-saved { background: #eff6ff; border-color: #c8dffc; }
.salary-payment-group.is-approved { background: #e7f4e8; border-color: #b7ddc6; }
.salary-payment-group:focus-within { border-color: var(--bs-primary); }
.salary-payment-group:has(.is-invalid) { border-color: var(--bs-danger); }
.salary-payment-group .salary-payment {
    flex: 1 1 0;
    min-width: 0;
    padding: 0 4px;
    border: 0;
    background: transparent;
    box-shadow: none;
    color: #000;
    font-size: 13px;
    font-variant-numeric: tabular-nums;
}
.salary-payment:disabled { cursor: default; caret-color: transparent; }
.payment-action {
    display: grid;
    place-items: center;
    width: 23px;
    height: 23px;
    border: 0;
    padding: 0;
    border-radius: 4px;
    font-size: 16px;
    line-height: 1;
    transition: color .15s, background-color .15s;
}
.payment-action .bi::before { display: block; }
.payment-action:focus-visible { outline: 2px solid var(--bs-primary); }
.payment-save { color: var(--bs-primary); background: #eaf3ff; }
.payment-save:enabled:hover, .payment-state { color: white; background: var(--bs-primary); }
.is-approved .payment-state { color: var(--bs-success); background: transparent; font-size: 19px; }
.salary-payment-menu-button { color: #556375; background: transparent; }
.salary-payment-menu-button:hover, .salary-payment-menu-button.show { background: #dee5ee; color: #152034; }
.payment-action:disabled { opacity: .5; }
.salary-payment-group .dropdown-menu { font-size: 13px; text-align: left; }
@media (prefers-reduced-motion: reduce) {
    .salary-payment-group, .payment-action { transition: none; }
}
/* --------- конец нового кода chat */
/* новый код chat: оформление ссылок ФИО */
.salary-employee-link { color: inherit; text-decoration: none; }
.salary-employee-link:hover { color: #0d6efd; text-decoration: underline; }
.salary-employee-link:focus-visible { outline: 2px solid #0d6efd; outline-offset: 2px; }
</style>
