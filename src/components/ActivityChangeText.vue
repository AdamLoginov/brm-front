<!-- --------- новый код chat: короткая запись об изменении видимых пользователю данных -->
<template>
    <!-- новый код chat: раскрытая запись с отдельной шапкой и списком значений -->
    <article v-if="detailed && visibleFields.length" class="change-card">
        <header class="change-header">
            <strong>{{ change.object }}</strong>
            <span class="action-tag" :class="'action-' + change.action">{{ detailActions[change.action] }}</span>
        </header>
        <dl v-if="displayedFields.length" class="change-properties" :class="{'change-comparison': change.action === 'update'}">
            <div v-for="field in displayedFields" :key="field.label" class="change-property">
                <dt>{{ field.label.replace(/,\s*₽$/, '') }}</dt>
                <dd>
                    <template v-if="change.action === 'update'">
                        <span class="visually-hidden">Было </span><span class="change-before">{{ showValue(field.before, field.label) }}</span>
                        <span class="change-arrow" aria-hidden="true">→</span>
                        <span class="visually-hidden">Стало </span>
                    </template>
                    <span>{{ showValue(change.action === 'delete' ? field.before : field.after, field.label) }}</span>
                </dd>
            </div>
        </dl>
    </article>
    <div v-else-if="!detailed && (visibleFields.length || !change.fields?.length)" class="change-line">
        <strong>{{ shortened(change.object) }}</strong>
        <span v-if="change.action !== parentAction" class="text-secondary"> · {{ actions[change.action] }}</span>
        <template v-for="(field, index) in displayedFields" :key="field.label">
            <span v-if="index === 0" class="text-secondary"> — </span><br v-else>
            <span>{{ fieldLabel(field.label) }}: </span>
            <template v-if="change.action === 'update'">
                <span>{{ shortened(showValue(field.before, field.label)) }}</span>
                <span aria-hidden="true"> → </span><span class="visually-hidden"> стало </span>
            </template>
            <span>{{ shortened(showValue(change.action === 'delete' ? field.before : field.after, field.label)) }}</span>
        </template>
    </div>
</template>

<script setup>
import {computed} from 'vue';
import {formatMoneyInput, normalizeMoneyInput} from '../utils/moneyInput.js';

const props = defineProps({
    change: {type: Object, required: true},
    parentAction: {type: String, required: true},
    compact: Boolean,
    detailed: Boolean, // новый код chat: оформление раскрытых подробностей
});
const actions = {create: 'добавлено', update: 'изменено', delete: 'удалено'};
const detailActions = {create: 'Добавлено', update: 'Изменено', delete: 'Удалено'};
const visibleFields = computed(() => (props.change.fields || []).filter(field => !field.hidden));
const nameFields = new Set(['Наименование', 'ФИО', 'ФИО сотрудника', 'Имя файла', 'Логин']);
const displayedFields = computed(() => {
    const change = props.change;
    const fields = visibleFields.value.filter(field => {
        if (change.action === 'update' || !nameFields.has(field.label)) return true;
        const name = change.action === 'delete' ? field.before : field.after;
        return !name || !change.object.endsWith(name) && !change.object.endsWith('«' + name + '»');
    });
    return props.compact ? fields.slice(0, 1) : fields;
});

function shortened(value) {
    if (!props.compact || value.length <= 90) return value;
    return value.slice(0, 89).trimEnd() + '…';
}

function fieldLabel(label) {
    const text = label.replace(/,\s*₽$/, '');
    return /^[А-ЯЁ][а-яё]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text;
}

function showValue(value, label) {
    if (value == null || value === '') return '—';
    const text = String(value);
    if (label.endsWith('₽') || text.endsWith('₽')) {
        const amount = normalizeMoneyInput(text.replace(/₽$/, ''));
        if (/^-?\d+(?:\.\d+)?$/.test(amount)) {
            const sign = amount.startsWith('-') ? '−' : '';
            const unsigned = amount.replace(/^-/, '').replace(/\.0+$/, '');
            return sign + formatMoneyInput(unsigned) + ' ₽';
        }
    }
    if (/^(Дата|Срок|Выполнена|Прочитано)/.test(label)) {
        const date = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}:\d{2})(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.exec(text);
        if (date) return date[3] + '.' + date[2] + '.' + date[1] + (date[4] ? ' ' + date[4] : '');
    }
    return text;
}
</script>

<style scoped>
.change-line { overflow-wrap: anywhere; white-space: pre-line; }
.change-line strong { font-weight: 600; }
/* --------- новый код chat: карточка подробностей журнала */
.change-card { min-width: 0; border: 1px solid #e2e7ef; border-radius: 10px; background: #fff; color: #263445; font-size: 13px; }
.change-header { display: flex; flex-wrap: wrap; align-items: baseline; gap: .25rem .75rem; padding: .45rem .75rem; background: #f8fafc; border-radius: 10px; }
.change-header strong { flex: 1 1 12rem; min-width: 0; overflow-wrap: anywhere; font-weight: 600; }
.change-header .action-tag { flex: none; margin-inline-start: auto; font-size: 12px; }
.change-card:has(.change-properties) .change-header { border-radius: 10px 10px 0 0; }
.change-properties { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 8rem), 1fr)); gap: .5rem 1rem; margin: 0; padding: .5rem .75rem; border-top: 1px solid #e9edf3; }
.change-comparison { grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr)); }
.change-property { min-width: 0; overflow-wrap: anywhere; }
.change-property dt { color: #536279; font-size: 12px; font-weight: 500; }
.change-property dd { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 .35rem; margin: .1rem 0 0; color: #212529; font-variant-numeric: tabular-nums; white-space: pre-line; }
.change-property dd > span { min-width: 0; max-width: 100%; }
.change-before, .change-arrow { color: #536279; }
/* --------- конец нового кода chat */
</style>
<!-- --------- конец нового кода chat -->
