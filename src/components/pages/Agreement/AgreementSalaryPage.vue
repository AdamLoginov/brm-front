<!-- --------- новый код chat: верхняя панель открытого раздела договора -->
<template>
    <div class="container-fluid pt-4" style="font-size: 14px;">
        <h4 v-if="section && section.items.length > 1">{{ section.title }}</h4>
        <nav v-if="section" class="nav nav-tabs mb-3" :aria-label="section.title">
            <!-- новый код chat: стрелка возврата к договору -->
            <router-link :to="{name:'agreement', params:{id:route.params.id}}" class="nav-link" title="Вернуться к договору" aria-label="Вернуться к договору">
                <i class="bi bi-arrow-left" aria-hidden="true"></i>
            </router-link>
            <router-link v-for="item in section.items" :key="item.route" :to="tabLink(item)"
                class="nav-link" exact-active-class="active">
                {{ item.label }}
            </router-link>
        </nav>
        <div class="salary-content">
            <router-view />
        </div>
    </div>
</template>
<!-- --------- конец нового кода chat -->

<script setup>
// --------- новый код chat: книга, табель и ведомости открываются за выбранный месяц
import { visibleGroups } from '../../../utils/agreementAccess'; // новый код chat
import { computed, provide, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { navigationGroups, selectedWorkOrderBookKey } from './agreementNavigation';

const route = useRoute();
const activeTab = computed(() => route.name === 'agreement-salary-payments' ? 'agreement-salary-accruals' : route.name);
const section = computed(() => visibleGroups(navigationGroups,route.params.id).find(group => group.items.some(item => item.route === activeTab.value)));
const selectedBookId = ref(null);
provide(selectedWorkOrderBookKey, selectedBookId);
watch([() => route.params.id, () => route.params.bookId], ([id, bookId], [previousId]) => {
    if (bookId || id !== previousId) selectedBookId.value = bookId || null;
}, {immediate: true});

function tabLink(item) {
    if (item.route === route.name) return route.fullPath;
    const target = {name: item.route, params: {id: route.params.id}};
    if (selectedBookId.value) {
        if (item.monthlyReport) target.params.bookId = selectedBookId.value;
        if (item.route === 'agreement-work-orders') target.query = {book: selectedBookId.value};
    }
    return target;
}
// --------- конец нового кода chat
</script>

<style scoped>
/* --------- новый код chat: область содержимого сохраняет высоту при загрузке */
.salary-content {
    min-height: 60vh;
}
/* --------- конец нового кода chat */
</style>

