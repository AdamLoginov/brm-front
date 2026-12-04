<!-- новый код chat: отдельные настройки подписантов передачи в договоре -->
<template>
    <form class="mt-3" @submit.prevent="save">
        <p v-if="error" class="alert alert-danger" role="alert">{{ error }}</p>
        <fieldset class="border rounded-3 p-3" :disabled="busy || !original">
            <h3 class="fs-6">Подписанты актов приёма-передачи</h3>
            <div class="row g-2 mb-3">
                <label class="col-sm-6">Подписант исполнителя<input v-model.trim="form.contractor_signer" class="form-control form-control-sm"></label>
                <label class="col-sm-6">Подписант заказчика<input v-model.trim="form.customer_signer" class="form-control form-control-sm"></label>
            </div>
            <button class="btn btn-primary btn-sm" :disabled="!changed">Сохранить</button>
            <span v-if="saved && !changed" class="text-success ms-2" role="status">Подписанты сохранены</span>
        </fieldset>
    </form>
</template>
<script setup>
import {computed,onMounted,ref} from 'vue';
import api from '../../../api';
import {workError} from './workOrderHelpers';
const props=defineProps({agreementId:String});
const url='/agreements/'+props.agreementId+'/work-orders/transfers/signers';
const form=ref({contractor_signer:'',customer_signer:''}),original=ref(null),busy=ref(true),saved=ref(false),error=ref('');
const changed=computed(()=>original.value && Object.keys(form.value).some(key=>form.value[key]!==original.value[key]));
function accept(data){form.value={...data};original.value={...data};}
onMounted(async()=>{
    try{accept((await api.get(url)).data);}catch(e){error.value=workError(e);}finally{busy.value=false;}
});
async function save(){
    busy.value=true;error.value='';saved.value=false;
    try{accept((await api.put(url,form.value)).data);saved.value=true;}catch(e){error.value=workError(e);}finally{busy.value=false;}
}
</script>
