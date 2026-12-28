<!-- новый код chat: форма менеджера на странице поставщика -->
<template>
  <WorkOrderDialog compact :title="manager?'Изменить менеджера':'Добавить менеджера'" :subtitle="supplier.Name" icon="bi-person" :busy="busy" @close="$emit('close')">
    <form id="manager-create-form" @submit.prevent="save">
      <fieldset class="row g-2" :disabled="busy">
        <label class="col-12">ФИО<input v-model.trim="form.full_name" required autocomplete="name" class="form-control form-control-sm mt-1"></label>
        <label class="col-12">Должность<input v-model.trim="form.position" class="form-control form-control-sm mt-1"></label>
        <label class="col-sm-6">Телефон<PhoneInput v-model="form.phone_number" class="form-control form-control-sm mt-1" /></label>
        <label class="col-sm-6">Email<input v-model.trim="form.email" type="email" autocomplete="email" class="form-control form-control-sm mt-1"></label>
        <label class="col-12">Комментарий<textarea v-model.trim="form.comment" rows="3" class="form-control form-control-sm mt-1"></textarea></label>
      </fieldset>
      <p v-if="error" class="alert alert-danger mt-3 mb-0" role="alert">{{ error }}</p>
    </form>
    <template #footer>
      <button class="btn btn-outline-secondary btn-sm" :disabled="busy" @click="$emit('close')">Отмена</button>
      <button class="btn btn-primary btn-sm" form="manager-create-form" :disabled="busy || !form.full_name">{{ busy ? 'Сохранение…' : manager?'Сохранить':'Создать менеджера' }}</button>
    </template>
  </WorkOrderDialog>
</template>
<script setup>
import PhoneInput from '../PhoneInput.vue'
import {reactive,ref} from 'vue';
import WorkOrderDialog from './Agreement/WorkOrderDialog.vue';
import api from '../../api';
const props=defineProps({supplier:{type:Object,required:true},manager:Object});
const emit=defineEmits(['close','saved']);
// новый код chat: общие поля создания и редактирования контакта.
const form=reactive(Object.fromEntries(['full_name','phone_number','email','position','comment'].map(key=>[key,props.manager?.[key] || ''])));
const error=ref(''),busy=ref(false);
async function save(){
  if(busy.value || !form.full_name)return;
  busy.value=true;error.value='';
  try{
    const base='/supplier/'+props.supplier.ID+'/manager/';
    if(props.manager)await api.put(base+props.manager.ID,form);
    else await api.post(base+'create',{...form,supplier_id:props.supplier.ID});
    emit('saved');
  }catch{error.value='Не удалось сохранить карточку менеджера.';}
  finally{busy.value=false;}
}
</script>
