<!-- --------- новый код chat: подробности выбранного действия журнала -->
<template>
    <section class="activity-changes" aria-label="Подробности действия" :aria-busy="loading">
        <!-- новый код chat: одна компактная запись на каждый объект -->
        <ActivityChangeText v-for="change in items" :key="change.id"
            :change="change" :parent-action="parentAction" detailed />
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
import ActivityChangeText from './ActivityChangeText.vue';

const props = defineProps({
    entryId: {type: [Number, String], required: true},
    parentAction: {type: String, required: true},
});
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
</style>
<!-- --------- конец нового кода chat -->
