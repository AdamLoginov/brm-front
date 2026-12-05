<!-- --------- новый код chat: карточка материала цеха -->
<template><WorkOrderDialog :title="material?'Изменить материал':'Новый материал'" :busy="busy" @close="$emit('close')"><form @submit.prevent="save"><div v-if="error" class="alert alert-danger">{{ error }}</div><fieldset :disabled="busy" class="border-0 p-0"><label class="form-label">Наименование</label><input v-model="form.name" required maxlength="200" class="form-control form-control-sm mb-3">
    <!-- --------- новый код chat: номенклатурный номер материала -->
    <fieldset class="mb-3"><legend class="form-label fs-6">Чей материал</legend>
        <div class="btn-group btn-group-sm" aria-label="Принадлежность материала">
            <input id="stock-customer" v-model="form.is_contractor" :value="false" class="btn-check" type="radio" name="stock-owner"><label for="stock-customer" class="btn btn-outline-primary">Заказчика</label>
            <input id="stock-contractor" v-model="form.is_contractor" :value="true" class="btn-check" type="radio" name="stock-owner"><label for="stock-contractor" class="btn btn-outline-primary">Подрядчика</label>
        </div>
    </fieldset>
    <label for="warehouse-material-nomenclature" class="form-label">Номенклатура</label>
    <input id="warehouse-material-nomenclature" v-model.trim="form.nomenclature_number" type="text" class="form-control form-control-sm mb-3">
    <!-- --------- конец нового кода chat -->
    <label class="form-label">Цех</label><select v-model="form.workshop_id" required class="form-select form-select-sm mb-3"><option :value="0" disabled>Выберите цех</option><option v-for="s in refs.workshops" :key="s.ID" :value="s.ID">{{ s.name }}</option></select><label class="form-label">Единица измерения</label><select v-model="form.unit_id" required class="form-select form-select-sm"><option :value="0" disabled>Выберите единицу</option><option v-for="u in refs.units" :key="u.ID" :value="u.ID">{{ u.name }}</option></select>
    <label for="warehouse-material-unit-price" class="form-label mt-3">Цена за единицу, ₽</label>
    <MoneyInputComponent id="warehouse-material-unit-price" v-model="unitPrice" class="form-control form-control-sm" placeholder="0,00" /> <!-- новый код chat -->
    <p class="text-secondary mt-2">После поступлений или использования цех и единицу изменить нельзя.</p><button class="btn btn-primary btn-sm">Сохранить</button></fieldset></form></WorkOrderDialog></template>
<script setup>
import {ref,reactive} from 'vue';import api from '../../../api';import WorkOrderDialog from './WorkOrderDialog.vue';import {workError} from './workOrderHelpers';
import MoneyInputComponent from '../../MoneyInputComponent.vue'; // новый код chat
import {moneyInputFromKopecks} from '../../../utils/moneyInput'; // новый код chat
const props=defineProps({agreementId:[String,Number],material:Object,refs:Object});const emit=defineEmits(['close','saved']);const busy=ref(false),error=ref('');const form=reactive({name:props.material?.name||'',
    nomenclature_number: props.material?.nomenclature_number || '', // новый код chat: сохраняем номер строкой
    is_contractor: props.material?.is_contractor ?? false, // новый код chat
    workshop_id:props.material?.workshop_id||0,unit_id:props.material?.unit_id||0});
// --------- новый код chat: перевод цены в целые копейки до отправки
const unitPrice = ref(moneyInputFromKopecks(props.material?.unit_price_kopecks));
const save = async () => {
    if (busy.value) return;
    const price = unitPrice.value || '0';
    if (!/^\d+(?:\.\d{1,2})?$/.test(price)) {
        error.value = 'Введите неотрицательную цену с точностью до копеек.';
        return;
    }
    const [rubles, fraction = ''] = price.split('.');
    const kopecks = Number(rubles + fraction.padEnd(2, '0'));
    if (!Number.isSafeInteger(kopecks)) {
        error.value = 'Слишком большая цена.';
        return;
    }
    busy.value = true;
    error.value = '';
    try {
        const url = `/agreements/${props.agreementId}/warehouse`;
        const payload = {...form, unit_price_kopecks: kopecks};
        if (props.material) await api.patch(`${url}/${props.material.ID}`, payload);
        else await api.post(`${url}/create`, payload);
        emit('saved');
    } catch (e) { error.value = workError(e); }
    finally { busy.value = false; }
};
// --------- конец нового кода chat
</script>
<!-- --------- конец нового кода chat -->
