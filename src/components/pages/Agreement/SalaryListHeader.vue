<template>
    <header class="d-flex flex-wrap align-items-center justify-content-between gap-2 p-3">
        <h1 class="h5 fw-semibold mb-0">
            <i class="bi text-primary me-2" :class="icon" aria-hidden="true"></i>{{ title }}
            <span v-if="!busy" class="text-secondary">{{ rows.length }}</span>
        </h1>
        <button type="button" class="btn btn-sm btn-outline-primary" :disabled="busy" @click="$emit('add')">
            <i class="bi bi-plus-lg me-1" aria-hidden="true"></i>{{ action }}
        </button>
    </header>
    <dl v-if="!busy" class="salary-totals bg-body-tertiary border-top mb-0">
        <div v-for="(item, index) in summary" :key="item.label">
            <dt>{{ item.label }}</dt>
            <dd :class="{ 'text-primary': index === 1 }">{{ formatMoney(item.amount) }}</dd>
        </div>
    </dl>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
    title: String, icon: String, action: String, busy: Boolean,
    rows: { type: Array, required: true },
    kind: { type: String, required: true },
});
defineEmits(['add']);

// Складываем целые копейки по статусам записей в списке.
const summary = computed(() => {
    const total = (label, include) => ({
        label,
        amount: props.rows.reduce((sum, row) => include(row) ? sum + BigInt(row.amount_kopecks) : sum, 0n),
    });
    switch (props.kind) {
        case 'penalties':
            return [
                total('К удержанию', row => row.status === 'active'),
                total('Закрыто', row => row.status === 'closed'),
                total('Прощено', row => row.status === 'forgiven'),
            ];
        case 'debts':
            return [
                total('Долг компании', row => !row.is_closed && row.side === 'company'),
                total('Долг сотрудников', row => !row.is_closed && row.side === 'employee'),
                total('Закрыто', row => row.is_closed),
            ];
        case 'bonuses':
            return [
                total('Всего назначено', () => true),
                total('К выплате', row => !row.is_paid),
                total('Выплачено', row => row.is_paid),
            ];
        default:
            return [
                total(props.kind === 'advances' ? 'Всего выплачено' : 'Всего назначено', () => true),
                total('К удержанию', row => !row.is_settled),
                total('Учтено в зарплате', row => row.is_settled),
            ];
    }
});

const rubles = new Intl.NumberFormat('ru-RU');
const formatMoney = amount => rubles.format(amount / 100n) + ',' + String(amount % 100n).padStart(2, '0') + ' ₽';
</script>

<style scoped>
.salary-totals {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    padding: 12px 0;
}
.salary-totals > div { padding: 0 16px; }
.salary-totals > div + div { border-left: 1px solid var(--bs-border-color); }
dt { color: var(--bs-secondary); font-size: 13px; font-weight: 400; }
dd { font-size: 18px; font-weight: 600; font-variant-numeric: tabular-nums; margin: 2px 0 0; overflow-wrap: anywhere; }
@media (max-width: 700px) {
    .salary-totals { grid-template-columns: 1fr; gap: 6px; }
    .salary-totals > div { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
    .salary-totals > div + div { border: 0; }
    dd { font-size: 14px; text-align: right; }
}
</style>
