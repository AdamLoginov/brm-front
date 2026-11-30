<!-- новый код chat: табель выбранной книги наряд-заданий -->
<template>
    <section>
        <header class="d-flex align-items-center flex-wrap gap-2 mb-3">
            <RouterLink class="btn btn-outline-secondary btn-sm" :to="{ name: 'agreement-work-orders', params: { id: route.params.id }, query: { book: route.params.bookId } }">
                <i class="bi bi-arrow-left me-1" aria-hidden="true"></i>К книге
            </RouterLink>
            <h2 class="fs-5 mb-0">Табель по книге</h2>
            <span v-if="book" class="ms-auto">{{ monthLabel }}</span>
            <button v-if="book" type="button" class="btn btn-outline-success btn-sm" :disabled="exporting" @click="exportExcel">
                <i class="bi bi-file-earmark-excel me-1" aria-hidden="true"></i>{{ exporting ? 'Выгрузка…' : 'Скачать в Excel' }}
            </button>
        </header>
        <div v-if="exportError" class="alert alert-danger" role="alert">{{ exportError }}</div>
        <div v-if="error" class="alert alert-danger" role="alert">
            {{ error }} <button class="btn btn-link btn-sm" @click="retry++">Повторить загрузку</button>
        </div>
        <p v-else-if="!book" class="text-secondary" role="status">Загрузка табеля…</p>
        <p v-else-if="!sheet.rows.length" class="text-secondary border rounded-3 p-3">В сменах этой книги пока нет сотрудников.</p>
        <div v-else class="border rounded-3 book-sheet">
            <!-- новый код chat: цвет в легенде соответствует часам этой смены во всех днях -->
            <div class="shift-legend" aria-label="Цеха и смены">
                <strong>Обозначения смен</strong>
                <span v-for="group in legend.values()" :key="group.key" class="legend-item"><i :style="{background: group.color}" aria-hidden="true"></i>{{ group.label }}</span>
            </div>
            <div class="sheet-scroll">
            <table class="table table-sm text-center align-middle mb-0">
                <caption class="visually-hidden">Часы сотрудников по сменам книги за {{ monthLabel }}</caption>
                <thead><tr>
                    <th scope="col" class="employee">Сотрудник</th>
                    <th v-for="day in days" :key="day.ID" scope="col">
                        <small :class="{ 'bg-warning-subtle': day.weekday === 'сб' || day.weekday === 'вс' }">{{ day.weekday }}</small>{{ day.number }}
                    </th>
                    <th scope="col">Итого, ч</th>
                </tr></thead>
                <tbody><tr v-for="row in sheet.rows" :key="row.id">
                    <th scope="row" class="employee" :title="row.name">{{ compactEmployeeName(row.name) }}</th>
                    <td v-for="day in days" :key="day.ID" class="day-cell" :style="cellBackground(row.days.get(day.ID))">
                        <template v-if="row.days.has(day.ID)">
                            <strong v-if="row.days.get(day.ID).shifts.length > 1" title="Всего часов за день">{{ displayHours(row.days.get(day.ID).total) }}</strong>
                            <span v-for="part in row.days.get(day.ID).shifts" :key="part.key" class="shift-hours" :style="{background:legend.get(part.key).color}" :title="legend.get(part.key).label">
                                <span class="visually-hidden">{{ legend.get(part.key).label }}: </span>{{ displayHours(part.hours) }}
                            </span>
                        </template>
                    </td>
                    <td class="fw-semibold">{{ displayHours(row.total) }}</td>
                </tr></tbody>
                <tfoot><tr>
                    <th scope="row" class="employee">Итого, ч</th>
                    <td v-for="day in days" :key="day.ID">{{ displayHours(sheet.dailyTotals.get(day.ID)) }}</td>
                    <td>{{ displayHours(sheet.total) }}</td>
                </tr></tfoot>
            </table>
            </div>
        </div>
    </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import api from '../../../api';
import { buildWorkOrderTimesheet, compactEmployeeName, workError } from './workOrderHelpers';

const route = useRoute();
const book = ref(null), error = ref(''), retry = ref(0);
const workshops = ref([]);
// новый код chat: скачивание Excel выбранной месячной книги
const exporting = ref(false), exportError = ref('');
async function exportExcel() {
    const selected = book.value;
    if (!selected || exporting.value) return;
    exporting.value = true;
    exportError.value = '';
    try {
        const response = await api.get(`/agreements/${route.params.id}/work-orders/books/${selected.ID}/timesheet/excel`, { responseType: 'blob' });
        if (selected !== book.value) return;
        const url = URL.createObjectURL(response.data);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Табель по книге — ${monthLabel.value}.xlsx`;
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
        if (selected === book.value) exportError.value = e.response?.data instanceof Blob ? await e.response.data.text() : workError(e);
    } finally { exporting.value = false; }
}
const monthLabel = computed(() => new Date(book.value.year, book.value.month - 1, 1)
    .toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' }));
const weekday = new Intl.DateTimeFormat('ru-RU', { weekday: 'short', timeZone: 'UTC' });
const days = computed(() => book.value.days.map(day => ({
    ID: day.ID, number: Number(day.date.slice(-2)), weekday: weekday.format(new Date(day.date))
})));
const sheet = computed(() => buildWorkOrderTimesheet(book.value));
const legend = computed(() => {
    const names = new Map(workshops.value.map(shop => [shop.ID, shop.name]));
    return new Map(sheet.value.groups.map(group => {
        const hue = ((group.workshopID - 1) * 137.5 + (group.number - 1) * 90 + 130) % 360;
        const label = (names.get(group.workshopID) || 'Цех № ' + group.workshopID) + ' · Смена ' + group.number;
        return [group.key, { ...group, label, color: `hsl(${hue} 65% 82%)` }];
    }));
});
const hourFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const displayHours = value => value === undefined ? '' : hourFormat.format(value / 100);

// новый код chat: цвет смены заполняет ячейку до границ при любой высоте строки
function cellBackground(cell) {
    if (!cell) return;
    const first = legend.value.get(cell.shifts[0].key).color;
    if (cell.shifts.length === 1) return { backgroundColor: first };
    const last = legend.value.get(cell.shifts.at(-1).key).color;
    return { backgroundImage: `linear-gradient(to bottom, ${first} 50%, ${last} 50%)` };
}

watch([() => route.params.id, () => route.params.bookId, retry], async ([id, bookId], previous, onCleanup) => {
    const controller = new AbortController();
    onCleanup(() => controller.abort());
    book.value = null;
    exportError.value = '';
    error.value = '';
    try {
        const options = { signal: controller.signal };
        const [response, references] = await Promise.all([
            api.get(`/agreements/${id}/work-orders/books/${bookId}`, options),
            api.get(`/agreements/${id}/work-references`, options)
        ]);
        if (!controller.signal.aborted) {
            workshops.value = references.data.workshops || [];
            book.value = response.data;
        }
    } catch (e) {
        if (!controller.signal.aborted) error.value = workError(e);
    }
}, { immediate: true });
</script>

<style scoped>
.book-sheet { overflow:hidden; }
.shift-legend { display:flex; flex-wrap:wrap; align-items:center; gap:5px 14px; padding:8px 12px; font-size:12px; border-bottom:1px solid var(--bs-border-color); }
.legend-item { display:inline-flex; align-items:center; gap:5px; }
.legend-item i { width:13px; height:13px; border-radius:3px; }
.sheet-scroll { overflow:auto; max-height:75vh; }
table { font-size:12px; font-variant-numeric:tabular-nums; }
th, td { min-width:32px; border-right:1px solid var(--bs-border-color); }
thead th { position:sticky; top:0; z-index:2; background:white; white-space:nowrap; }
thead th:has(small) { padding:0; }
thead small { display:block; font-size:12px; font-weight:400; border-bottom:1px solid var(--bs-border-color); }
.employee { position:sticky; left:0; z-index:1; min-width:140px; max-width:220px; background:var(--bs-body-bg); text-align:left; }
thead .employee { z-index:3; }
.table > tbody > tr > .day-cell { padding:0; font-weight:600; }
.shift-hours { display:block; padding:3px 2px; color:#212529; }
tfoot td, tfoot th, thead .employee { background:var(--bs-tertiary-bg); font-weight:600; }
</style>
