<!-- --------- новый код chat: журнал действий пользователей -->
<template>
    <div class="container-fluid py-3 activity-page">
        <header class="activity-header">
            <h1 class="d-flex align-items-center gap-2"><i class="bi bi-clock-history activity-icon" aria-hidden="true"></i>Журнал действий</h1>
            <button type="button" class="btn btn-outline-secondary btn-sm" :disabled="loading" @click="loadPage(1)">
                <i class="bi bi-arrow-clockwise me-1" aria-hidden="true"></i>Обновить
            </button>
        </header>
        <!-- новый код chat: совместные фильтры по автору, действию и периоду -->
        <section class="activity-panel mb-3" aria-labelledby="activity-filter-title">
            <h2 id="activity-filter-title" class="panel-title"><i class="bi bi-sliders text-primary" aria-hidden="true"></i>Фильтры</h2>
            <div class="activity-filters">
            <label>Сотрудник<select v-model="author" class="form-select form-select-sm"><option value="">Все сотрудники</option><option v-for="user in users" :key="user.ID" :value="user.ID">{{ [user.employee_card?.surname,user.employee_card?.name,user.employee_card?.middle_name].filter(Boolean).join(' ') || user.login }} ({{ user.login }})</option></select></label>
            <label>Действие<select v-model="action" class="form-select form-select-sm"><option value="">Все действия</option><option v-for="(item,key) in actions" :key="key" :value="key">{{ item.label }}</option></select></label>
            <label>Дата с<input v-model="from" type="date" :max="to" class="form-control form-control-sm"></label>
            <label>Дата по<input v-model="to" type="date" :min="from" class="form-control form-control-sm"></label>
        </div>
        </section>
        <p v-if="usersError" class="text-danger">{{ usersError }} <button class="btn btn-link btn-sm" @click="loadUsers">Повторить</button></p>
        <section class="activity-panel" aria-label="Действия пользователей" :aria-busy="loading">
            <h2 class="panel-title"><i class="bi bi-list-ul text-primary" aria-hidden="true"></i>Записи журнала <span v-if="!loading && !error" class="badge rounded-pill text-bg-light border">{{ total }}</span></h2>
            <div v-if="error" class="alert alert-danger m-3 py-2" role="alert">
                {{ error }} <button type="button" class="btn btn-link btn-sm" @click="loadPage(page)">Повторить</button>
            </div>
            <div v-if="!items.length && loading" class="activity-empty" role="status">Загружаем журнал…</div>
            <div v-else-if="!items.length && !error" class="activity-empty">Записей не найдено.</div>
            <!-- новый код chat: таблица прокручивается вместе со страницей -->
            <div v-if="items.length">
                <table class="table align-middle mb-0 activity-table">
                    <caption class="visually-hidden">Последние действия пользователей</caption>
                    <thead><tr><th scope="col">Дата и время</th><th scope="col">Пользователь</th><th scope="col">Действие</th><th scope="col">Что изменилось</th><th scope="col"><span class="visually-hidden">Подробности</span></th></tr></thead>
                    <tbody v-for="entry in items" :key="entry.id">
                        <tr>
                            <td class="entry-date">
                                <time :datetime="entry.created_at">
                                    <span class="d-block">{{ dateFormat.format(new Date(entry.created_at)) }}</span>
                                    <small class="d-block text-secondary">{{ timeFormat.format(new Date(entry.created_at)) }}</small>
                                </time>
                            </td>
                            <td class="entry-user">{{ entry.user_login }}</td>
                            <td class="entry-action"><span class="action-tag" :class="actions[entry.action]?.style">{{ actions[entry.action]?.label || entry.action }}</span></td>
                            <!-- новый код chat: подробности раскрываются на месте краткой записи -->
                            <td class="activity-description">
                                <ActivityChanges v-if="expandedId === entry.id" :id="'activity-changes-'+entry.id"
                                    :entry-id="entry.id" :parent-action="entry.action" />
                                <ActivityChangeText v-else-if="entry.preview" :change="entry.preview"
                                    :parent-action="entry.action" :compact="entry.has_details" />
                                <template v-else>{{ entry.object }}</template>
                            </td>
                            <td class="text-end activity-detail-action">
                                <button v-if="entry.has_details" type="button" class="btn btn-link btn-sm p-0 text-nowrap"
                                    :aria-expanded="expandedId === entry.id" :aria-controls="expandedId === entry.id ? 'activity-changes-'+entry.id : undefined"
                                    @click="expandedId = expandedId === entry.id ? null : entry.id">
                                    {{ expandedId === entry.id ? 'Свернуть' : 'Подробности' }}
                                </button>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <nav v-if="!loading && !error && total" class="activity-pagination" aria-label="Страницы журнала">
                <button type="button" class="btn btn-outline-secondary btn-sm" :disabled="page === 1" @click="loadPage(page-1)">Назад</button>
                <span>Страница {{ page }} из {{ Math.ceil(total/pageSize) }}</span>
                <button type="button" class="btn btn-outline-secondary btn-sm" :disabled="page*pageSize >= total" @click="loadPage(page+1)">Далее</button>
            </nav>
        </section>
    </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import api from '../../api';
import ActivityChanges from '../ActivityChanges.vue'; // новый код chat
import ActivityChangeText from '../ActivityChangeText.vue'; // новый код chat

const actions = {
    create: {label: 'Добавление', style: 'action-create'},
    update: {label: 'Изменение', style: 'action-update'},
    delete: {label: 'Удаление', style: 'action-delete'},
};
const dateFormat = new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit', month: '2-digit', year: 'numeric',
});
const timeFormat = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit',
});
const items = ref([]);
const expandedId = ref(null); // новый код chat
const pageSize = 100;
const page = ref(1), total = ref(0);
const users = ref([]), usersError = ref(''), author = ref(''), action = ref(''), from = ref(''), to = ref('');
async function loadUsers(){
    usersError.value='';
    try { users.value=(await api.get('/users')).data; }
    catch { usersError.value='Не удалось загрузить список сотрудников.'; }
}
function boundary(value, nextDay=false){
    if(!value)return undefined;
    const date=new Date(value+'T00:00:00');
    if(nextDay)date.setDate(date.getDate()+1);
    return date.toISOString();
}
const loading = ref(false);
const error = ref('');
let activeRequest;

async function loadPage(nextPage) {
    activeRequest?.abort();
    const request = new AbortController();
    activeRequest = request;
    page.value = nextPage;
    items.value = [];
    expandedId.value = null;
    loading.value = true;
    error.value = '';
    try {
        if(from.value && to.value && from.value > to.value){
            error.value='Дата начала должна быть не позже даты окончания.';
            return;
        }
        const {data} = await api.get('/activity-log', {
            params: {limit: pageSize, page: nextPage, author: author.value || undefined, action: action.value || undefined,
                from: boundary(from.value), until: boundary(to.value,true)},
            signal: request.signal,
        });
        if (request.signal.aborted) return;
        items.value = data.items;
        if (!items.value.some(item => item.id === expandedId.value && item.has_details)) expandedId.value = null; // новый код chat
        total.value = data.total;
        const lastPage=Math.max(1,Math.ceil(data.total/pageSize));
        if(nextPage>lastPage)loadPage(lastPage);
    } catch {
        if (!request.signal.aborted) error.value = 'Не удалось загрузить журнал действий.';
    } finally {
        if (!request.signal.aborted) loading.value = false;
    }
}
watch([author,action,from,to],()=>loadPage(1));
onMounted(() => { loadUsers(); loadPage(1); });
onBeforeUnmount(() => activeRequest?.abort());
</script>

<style scoped>
.activity-page { color: #263445; font-size: 14px; }
.activity-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
.activity-header h1 { margin: 0; font-size: 24px; font-weight: 650; }
.activity-page .btn { font-size: 13px; border-radius: 7px; }
.activity-panel { border: 1px solid #e2e7ef; border-radius: 12px; background: #fff; }
.activity-table { color: #212529; font-size: 13px; }
.activity-table th, .activity-table td { padding: 9px 14px; border-color: #e9edf3; }
.activity-table th { background: #f8fafc; color: #536279; font-size: 12px; font-weight: 600; white-space: nowrap; }
.activity-table td { overflow-wrap: anywhere; vertical-align: top; }
.activity-description { width: 65%; min-width: 16rem; }
.activity-table time { font-variant-numeric: tabular-nums; white-space: nowrap; }
.activity-table tbody:last-child tr:last-child td { border-bottom: 0; }
/* новый код chat: одинаковые метки действий в списке и раскрытой записи */
.activity-panel :deep(.action-tag) { display: inline-block; padding: 2px 8px; border-radius: 20px; font-size: 12px; background: #f0f3f7; }
.activity-panel :deep(.action-create) { background: #e9f6ec; color: #216239; }
.activity-panel :deep(.action-update) { background: #edf3fc; color: #315e9c; }
.activity-panel :deep(.action-delete) { background: #fbeef0; color: #9a3444; }
.entry-action .action-tag { font-size: 11px; }
.entry-action .action-tag.action-update { line-height: 1.3; padding: 1px 6px; }
.activity-empty { padding: 32px 16px; text-align: center; color: #65738a; }
.activity-pagination { display: flex; justify-content: center; align-items: center; gap: 12px; padding: 10px; border-top: 1px solid #e2e7ef; font-size: 13px; }
.activity-icon { display: inline-grid; place-items: center; width: 36px; height: 36px; border-radius: 9px; color: var(--bs-primary); background: var(--bs-primary-bg-subtle); font-size: 18px; }
.panel-title { display: flex; align-items: center; gap: 8px; margin: 0; padding: 11px 15px; border-radius: 11px 11px 0 0; border-bottom: 1px solid var(--bs-border-color); background: var(--bs-tertiary-bg); font-size: 15px; font-weight: 600; }
.activity-filters { display: grid; grid-template-columns: minmax(0, 2fr) repeat(3, minmax(0, 1fr)); gap: 12px; padding: 12px 15px; }
.activity-filters label { min-width: 0; font-size: 13px; font-weight: 600; }
.activity-filters :is(input, select) { margin-top: 4px; min-width: 0; }
.activity-panel { container: activity-log / inline-size; min-width: 0; }
@media (max-width: 991px) {
    .activity-filters { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@container activity-log (max-width: 850px) {
    .activity-table, .activity-table tbody { display: block; }
    .activity-table thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    .activity-table tbody + tbody { border-top: 1px solid var(--bs-border-color); }
    .activity-table tr { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; grid-template-areas: "date user action" "summary summary summary" "details details details"; align-items: center; gap: 4px 10px; padding: 10px 12px; }
    .activity-table td { min-width: 0; max-width: 100%; padding: 0; border: 0; }
    .activity-table .entry-date { grid-area: date; }
    .activity-table .entry-user { grid-area: user; font-weight: 600; }
    .activity-table .entry-action { grid-area: action; }
    .activity-table time { white-space: normal; }
    .activity-description { grid-area: summary; width: auto; }
    .activity-detail-action { grid-area: details; justify-self: start; }
    .activity-detail-action:not(:has(button)) { display: none; }
}
@container activity-log (max-width: 360px) {
    .activity-table tr { grid-template-columns: minmax(0,1fr) auto; grid-template-areas: "date action" "user user" "summary summary" "details details"; }
    .activity-description :deep(.change-properties) { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 480px) {
    .activity-filters label:nth-child(-n+2) { grid-column: 1 / -1; }
    .activity-header h1 { font-size: 20px; }
    .activity-pagination { flex-wrap: wrap; }
}
</style>
<!-- --------- конец нового кода chat -->
