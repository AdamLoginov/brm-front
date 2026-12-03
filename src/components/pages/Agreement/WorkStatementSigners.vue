<!-- новый код chat: настройки подписей ведомости по цехам договора -->
<template>
    <form class="mt-3" @submit.prevent="save">
        <p v-if="error" class="alert alert-danger" role="alert">{{ error }}</p>
        <fieldset :disabled="busy" class="border rounded-3 p-3">
            <label class="form-label">Цех
                <select v-model="shopID" class="form-select form-select-sm" @change="selectShop">
                    <option v-for="shop in shops" :key="shop.ID" :value="shop.ID">{{ shop.name }}</option>
                </select>
            </label>
            <template v-if="selectedShop">
                <fieldset>
                    <legend class="signer-heading">Утверждаю</legend>
                    <div class="row g-2">
                        <label class="col-sm-7">Должность<input v-model="signerDraft.approver.position" class="form-control form-control-sm mt-1"></label>
                        <label class="col-sm-5">ФИО<input v-model="signerDraft.approver.name" class="form-control form-control-sm mt-1"></label>
                    </div>
                </fieldset>
                <fieldset class="mt-3">
                    <legend class="signer-heading">Подписи под таблицей</legend>
                    <div v-for="(signer, index) in signerDraft.signers" :key="signer.key" class="signer-row border rounded-2 p-2 mb-2">
                        <div class="d-flex justify-content-between align-items-center mb-1">
                            <span class="fw-semibold">Подписант {{ index+1 }}</span>
                            <div class="btn-group btn-group-sm" :aria-label="'Действия с подписантом '+(index+1)" role="group">
                                <button type="button" class="btn btn-outline-secondary" title="Переместить выше" :aria-label="'Переместить подписанта '+(index+1)+' выше'" :disabled="index===0" @click="moveSigner(index,-1)"><i class="bi bi-arrow-up" aria-hidden="true"></i></button>
                                <button type="button" class="btn btn-outline-secondary" title="Переместить ниже" :aria-label="'Переместить подписанта '+(index+1)+' ниже'" :disabled="index===signerDraft.signers.length-1" @click="moveSigner(index,1)"><i class="bi bi-arrow-down" aria-hidden="true"></i></button>
                                <button type="button" class="btn btn-outline-danger" title="Убрать из списка" :aria-label="'Убрать подписанта '+(index+1)" @click="removeSigner(index)"><i class="bi bi-trash" aria-hidden="true"></i></button>
                            </div>
                        </div>
                        <div class="row g-2">
                            <label class="col-sm-7">Должность<input v-model="signer.position" :aria-label="'Должность подписанта '+(index+1)" class="form-control form-control-sm mt-1"></label>
                            <label class="col-sm-5">ФИО<input v-model="signer.name" :aria-label="'ФИО подписанта '+(index+1)" class="form-control form-control-sm mt-1"></label>
                        </div>
                    </div>
                    <button type="button" class="btn btn-sm btn-outline-primary" @click="signerDraft.signers.push(newSigner())"><i class="bi bi-plus-lg me-1" aria-hidden="true"></i>Добавить подписанта</button>
                </fieldset>

                <button class="btn btn-primary btn-sm mt-3" :disabled="!changed">Сохранить</button>
                <span v-if="saved && !changed" class="ms-2 text-success" role="status">Подписанты сохранены</span>
            </template>
            <p v-else-if="!busy && !error" class="mb-0">В договоре пока нет цехов.</p>
        </fieldset>
    </form>
</template>
<script setup>
import {ref,computed,onMounted} from 'vue';
import api from '../../../api';
import {workError} from './workOrderHelpers';
const props=defineProps({agreementId:[String,Number]});
const base='/agreements/'+props.agreementId+'/work-references';
const shops=ref([]),shopID=ref(0),busy=ref(true),saved=ref(false),error=ref('');
const selectedShop=computed(()=>shops.value.find(shop=>shop.ID===shopID.value));
let signerKey=0;
function signerFields(value) {
    return {position:value?.position||'', name:value?.name||''};
}
function newSigner(value) {
    return {key:++signerKey, ...signerFields(value)};
}
function signerSettings(value) {
    return {approver:signerFields(value?.approver), signers:(value?.signers||[]).map(signerFields)};
}
const signerDraft=ref(signerSettings());
function resetSigners(value) {
    signerDraft.value={approver:signerFields(value?.approver), signers:(value?.signers||[]).map(newSigner)};
}
function moveSigner(index,offset) {
    const list=signerDraft.value.signers;
    const [signer]=list.splice(index,1);
    list.splice(index+offset,0,signer);
}
function removeSigner(index) {
    const signer=signerDraft.value.signers[index];
    if ((signer.name||signer.position) && !confirm('Убрать подписанта из списка?')) return;
    signerDraft.value.signers.splice(index,1);
}

const changed=computed(()=>JSON.stringify(signerSettings(signerDraft.value))!==JSON.stringify(signerSettings(selectedShop.value?.statement_signers)));
function selectShop(){
    resetSigners(selectedShop.value?.statement_signers);
    saved.value=false;
    error.value='';
}
onMounted(async()=>{
    try{
        shops.value=(await api.get(base)).data.workshops || [];
        shopID.value=shops.value[0]?.ID || 0;
        selectShop();
    }catch(e){error.value=workError(e);}
    finally{busy.value=false;}
});
async function save(){
    if(!changed.value || busy.value)return;
    const shop=selectedShop.value, settings=signerSettings(signerDraft.value);
    busy.value=true;error.value='';
    try{
        await api.patch(base+'/workshops/'+shop.ID,{name:shop.name,statement_signers:settings});
        shop.statement_signers=settings;
        saved.value=true;
    }catch(e){error.value=workError(e);}
    finally{busy.value=false;}
}
</script>
<style scoped>
.signer-heading { float:none; margin-bottom:6px; font-size:14px; font-weight:600; }
.signer-row .btn { padding:2px 6px; }
</style>
