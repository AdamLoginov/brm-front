<!-- новый код chat: общее окно перенумерации сохранённой ведомости -->
<template>
    <WorkOrderDialog compact title="Изменить номер ведомости" :busy="busy" @close="$emit('close')">
        <form @submit.prevent="save">
            <label class="form-label d-block">Номер ведомости
                <input v-model.number="number" class="form-control form-control-sm mt-1" type="number" min="1" max="4294967295" step="1" required :disabled="busy">
            </label>
            <div v-if="error" class="alert alert-danger mt-2" role="alert">{{ error }}</div>
            <div class="d-flex justify-content-end gap-2 mt-3">
                <button type="button" class="btn btn-outline-secondary btn-sm" :disabled="busy" @click="$emit('close')">Отмена</button>
                <button class="btn btn-primary btn-sm" :disabled="busy || number===document.number">Сохранить</button>
            </div>
        </form>
    </WorkOrderDialog>
</template>
<script setup>
import {ref} from 'vue';
import api from '../../../api';
import WorkOrderDialog from './WorkOrderDialog.vue';
import {workError} from './workOrderHelpers';
const props=defineProps({document:Object,base:String});
const emit=defineEmits(['close','saved']);
const number=ref(props.document.number || ''),busy=ref(false),error=ref('');
async function save(){
    if(busy.value)return;
    busy.value=true;error.value='';
    try{
        await api.put(props.base+'/'+props.document.id+'/number',{number:number.value});
        emit('saved');
    }catch(e){error.value=workError(e);}finally{busy.value=false;}
}
</script>
