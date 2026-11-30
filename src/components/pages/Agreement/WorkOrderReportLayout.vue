<!-- --------- новый код chat: открытие отчёта без предварительного выбора книги -->
<template>
    <RouterView v-if="route.params.bookId" />
    <div v-else-if="status === 'loading'" class="p-3 text-secondary" role="status">Загрузка списка книг…</div>
    <div v-else-if="status === 'error'" class="alert alert-danger" role="alert">
        Не удалось загрузить список книг для этого договора.
        <button type="button" class="btn btn-link btn-sm" @click="retry++">Повторить</button>
    </div>
    <div v-else class="border rounded-3 bg-white p-3">
        <p class="mb-2">Для этого договора пока нет книги наряд-заданий. Создайте книгу за нужный месяц, чтобы открыть отчёт.</p>
        <RouterLink :to="{name: 'agreement-work-orders', params: {id: route.params.id}}" class="btn btn-outline-primary btn-sm">Перейти в книгу наряд-заданий</RouterLink>
    </div>
</template>

<script setup>
import { ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import api from '../../../api';
import { restoreSalaryMonth } from '../../../utils/salaryMonthStorage'; // новый код chat: последний месяц открытой книги

const route = useRoute();
const router = useRouter();
const status = ref('loading');
const retry = ref(0);

watch([() => route.path, retry], async ([path], previous, onCleanup) => {
    if (route.params.bookId) return;

    const controller = new AbortController();
    onCleanup(() => controller.abort());
    status.value = 'loading';
    try {
        const {data: books} = await api.get(`/agreements/${route.params.id}/work-orders`, {signal: controller.signal});
        if (controller.signal.aborted || path !== route.path) return;
        if (!books.length) {
            status.value = 'empty';
            return;
        }
        await router.replace({
            name: route.name,
            params: {id: route.params.id, bookId: restoreSalaryMonth(route.params.id, 'work-orders', books)}, // новый код chat
            query: route.query,
            hash: route.hash,
        });
    } catch {
        if (!controller.signal.aborted && path === route.path) status.value = 'error';
    }
}, {immediate: true, flush: 'post'});
</script>
<!-- --------- конец нового кода chat -->
