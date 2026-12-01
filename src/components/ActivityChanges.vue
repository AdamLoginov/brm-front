<!-- --------- новый код chat: подробности выбранного действия журнала -->
<template>
    <section class="activity-changes" aria-label="Подробности действия" :aria-busy="loading">
        <div v-for="change in items" :key="change.id" class="change-record border rounded-3 bg-white">
            <header class="d-flex flex-wrap align-items-baseline gap-2">
                <strong>{{ change.object }}</strong>
                <span class="text-secondary">{{ actions[change.action] }}</span>
            </header>
            <table v-if="change.fields?.length" class="change-fields">
                <caption class="visually-hidden">{{ change.object }}</caption>
                <thead><tr>
                    <th scope="col">Поле</th>
                    <th v-if="change.action !== 'create'" scope="col">Было</th>
                    <th v-if="change.action !== 'delete'" scope="col">{{ change.action === 'create' ? 'Добавлено' : 'Стало' }}</th>
                </tr></thead>
                <tbody>
                    <tr v-for="field in change.fields" :key="field.label">
                        <th scope="row">{{ field.label }}</th>
                        <td v-if="field.hidden" :colspan="change.action === 'update' ? 2 : 1" class="text-secondary">
                            {{ actions[change.action] }}. Значение скрыто.
                        </td>
                        <template v-else>
                            <td v-if="change.action !== 'create'">{{ showValue(field.before, field.label) }}</td>
                            <td v-if="change.action !== 'delete'">{{ showValue(field.after, field.label) }}</td>
                        </template>
                    </tr>
                </tbody>
            </table>
        </div>
        <div v-if="error" class="alert alert-danger py-1 px-2 mb-0" role="alert">
            {{ error }} <button type="button" class="btn btn-link btn-sm" @click="load">Повторить</button>
        </div>
        <span v-else-if="loading" role="status" class="text-secondary">Загрузка подробностей…</span>
        <button v-else-if="hasMore" type="button" class="btn btn-outline-secondary btn-sm align-self-start" @click="load">Показать ещё</button>
        <span v-else-if="!items.length" class="text-secondary">Для этой записи подробности не сохранены.</span>
    </section>
</template>

<script setup>
import { onBeforeUnmount, ref, watch } from 'vue';
import api from '../api';

const props = defineProps({entryId: {type: [Number, String], required: true}});
const actions = {create: 'Добавлено', update: 'Изменено', delete: 'Удалено'};
// новый код chat: списки из карточек и настроек цеха показываем в читаемом виде.
const listFields = new Set(['Телефоны', 'Электронная почта', 'Отключены суточные у сотрудников №', 'Скрыты сотрудники №']);
function showValue(value, label) {
    if (value == null) return '—';
    if (value === '') return 'Пустая строка';
    if (!listFields.has(label) && label !== 'Подписанты ведомости') return value;
    try {
        const data = JSON.parse(value);
        if (listFields.has(label) && Array.isArray(data)) return data.join(', ') || '—';
        if (label === 'Подписанты ведомости' && data) {
            const signerName = signer => [signer?.position, signer?.name].filter(Boolean).join(' — ');
            const approver = signerName(data.approver);
            return [approver && 'Утверждает — ' + approver, ...(data.signers || []).map(signerName)]
                .filter(Boolean).join('\n') || '—';
        }
    } catch { /* Старые записи могут содержать обычный текст. */ }
    return value;
}
const items = ref([]);
const hasMore = ref(false);
const loading = ref(false);
const error = ref('');
let activeRequest;

async function load() {
    activeRequest?.abort();
    const request = new AbortController();
    activeRequest = request;
    loading.value = true;
    error.value = '';
    try {
        const {data} = await api.get(`/activity-log/${props.entryId}/changes`, {
            params: {limit: 50, after: items.value.at(-1)?.id},
            signal: request.signal,
        });
        if (request.signal.aborted) return;
        items.value = items.value.concat(data.items);
        hasMore.value = data.has_more;
    } catch {
        if (!request.signal.aborted) error.value = 'Не удалось загрузить подробности.';
    } finally {
        if (!request.signal.aborted) loading.value = false;
    }
}

watch(() => props.entryId, () => {
    items.value = [];
    hasMore.value = false;
    load();
}, {immediate: true});
onBeforeUnmount(() => activeRequest?.abort());
</script>

<style scoped>
.activity-changes { display: flex; flex-direction: column; gap: .5rem; font-size: 13px; }
.change-record header { padding: .4rem .65rem; }
.change-fields { width: 100%; table-layout: fixed; }
.change-fields th, .change-fields td { text-align: left; vertical-align: top; padding: .3rem .65rem; border-top: 1px solid var(--bs-border-color); overflow-wrap: anywhere; }
.change-fields thead th { background: #f8f9fa; color: #536279; font-size: 12px; }
.change-fields tbody th { font-weight: 500; }
.change-fields td { white-space: pre-wrap; }
</style>
<!-- --------- конец нового кода chat -->
