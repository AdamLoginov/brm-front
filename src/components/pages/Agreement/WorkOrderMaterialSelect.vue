<!-- --------- новый код chat: одиночный выбор складского материала с поиском -->
<template>
    <MultiSelect v-model="selection" class="material-picker" plain-selection :multiple="false"
        :options="materials" :label-key="materialLabel" search-key="nomenclature_number"
        placeholder="Выберите материал" search-placeholder="Поиск по названию или номенклатуре" />
</template>
<script setup>
import {computed} from 'vue';
import MultiSelect from '../../MultiSelect.vue';
import {quantityDisplay} from './workOrderHelpers';

const props = defineProps({materials: Array, unitName: Function});
const materialID = defineModel({type: Number, required: true});
const selection = computed({
    get: () => materialID.value ? [materialID.value] : [],
    set: ids => { materialID.value = ids[0] || 0; }
});
const materialLabel = material => {
    const number = material.nomenclature_number ? ` (${material.nomenclature_number})` : '';
    return `${material.name}${number} · ${material.is_contractor ? 'подрядчика' : 'заказчика'} ${material.available == null ? '' : `· доступно ${quantityDisplay(material.available)}`} ${props.unitName(material.unit_id)}`; // новый код chat
};
</script>
<style scoped>
.material-picker { min-width: 0; }
.material-picker :deep(.multi-select-dropdown) { position: relative; top: auto; margin-top: 4px; max-height: min(250px, 42vh); }
.material-picker :deep(.multi-select-option span) { overflow-wrap: anywhere; }
fieldset:disabled .material-picker { pointer-events: none; }
</style>
<!-- --------- конец нового кода chat -->

