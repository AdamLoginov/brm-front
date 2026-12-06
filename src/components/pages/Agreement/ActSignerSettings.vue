<!-- новый код chat: самостоятельный список подписантов актов договора -->
<template>
    <form class="mt-3" @submit.prevent="save"><fieldset :disabled="busy" class="border-0 p-0">
        <div v-if="error" class="alert alert-danger">{{ error }}</div>
        <!-- новый код chat: отдельные списки подписантов для цеха -->
        <label class="form-label">Цех<select class="form-select form-select-sm" :value="shopID" @change="selectShop(Number($event.target.value),$event.target)">
            <option v-for="shop in shops" :key="shop.ID" :value="shop.ID">{{ shop.name }}</option>
        </select></label>
        <p v-if="!busy && !shops.length" class="text-secondary">В договоре пока нет цехов.</p>
        <template v-if="shopID">
        <section v-for="(label,key) in roles" :key="key" class="border rounded-3 mb-2 p-3">
            <h3 class="fs-6">{{ label }}</h3>
            <div v-for="(person,i) in settings[key]" :key="i" class="d-flex flex-wrap gap-2 mb-2">
                <label>Должность<input v-model.trim="person.position" class="form-control form-control-sm" required></label>
                <label>ФИО<input v-model.trim="person.name" class="form-control form-control-sm" required></label>
                <button type="button" class="btn btn-link text-danger align-self-end" aria-label="Удалить подписанта" @click="remove(key,i)"><i class="bi bi-trash"></i></button>
            </div>
            <button type="button" class="btn btn-outline-primary btn-sm" @click="settings[key].push({position:'',name:''})">Добавить подписанта</button>
        </section>
        <button class="btn btn-primary btn-sm" :disabled="!ready || !changed">Сохранить</button>
        <span v-if="saved && !changed" class="text-success ms-2" role="status">Подписанты сохранены</span>
        </template>
    </fieldset></form>
</template>
<script setup>
import {computed,onMounted,ref} from 'vue';
import api from '../../../api';
import {workError} from './workOrderHelpers';
const props=defineProps({agreementId:String}), roles={passed:'Сдал',accepted:'Принял'};
const url='/agreements/'+props.agreementId+'/work-orders/acts/signers';
const settings=ref({passed:[],accepted:[]}),busy=ref(true),error=ref(''),saved=ref(false),original=ref(''),ready=ref(false);
const changed=computed(()=>JSON.stringify(settings.value)!==original.value);
function remove(key,i){if(confirm('Убрать подписанта из списка?'))settings.value[key].splice(i,1);}
const shops=ref([]),shopID=ref(0); // новый код chat
function selectShop(id,select){
    if(shopID.value && changed.value && !confirm('Перейти в другой цех без сохранения изменений?')){select.value=shopID.value;return;}
    shopID.value=id;
    const data=shops.value.find(shop=>shop.ID===id)?.act_signers;
    original.value=JSON.stringify({passed:data?.passed||[],accepted:data?.accepted||[]});
    settings.value=JSON.parse(original.value);saved.value=false;error.value='';
}
onMounted(async()=>{try{const {data}=await api.get('/agreements/'+props.agreementId+'/work-references');shops.value=data.workshops||[];selectShop(shops.value[0]?.ID||0);ready.value=true;}catch(e){error.value=workError(e);}finally{busy.value=false;}});
async function save(){busy.value=true;error.value='';try{await api.put(url,settings.value,{params:{workshop_id:shopID.value}});original.value=JSON.stringify(settings.value);shops.value.find(shop=>shop.ID===shopID.value).act_signers=JSON.parse(original.value);saved.value=true;}catch(e){error.value=workError(e);}finally{busy.value=false;}}
</script>
