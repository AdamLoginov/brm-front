<!-- новый код chat: создание поставщика и управление категориями в одном окне -->
<template>
  <WorkOrderDialog :title="supplier?'Изменить поставщика':'Добавить поставщика'" icon="bi-box-seam" :busy="busy" @close="$emit('close')">
    <form id="supplier-create" @submit.prevent="save">
      <fieldset :disabled="busy" class="border-0 p-0">
        <label class="form-label w-100">Наименование компании
          <input v-model.trim="name" required class="form-control form-control-sm mt-1">
        </label>
        <label class="form-label w-100 mt-2">Сайт
          <input v-model.trim="link" class="form-control form-control-sm mt-1" placeholder="example.ru">
        </label>
        <label class="d-flex align-items-center justify-content-between gap-2 bg-light rounded-3 px-3 py-2 mt-2">
          <span class="fw-semibold small"><i class="bi bi-shop me-2 text-primary" aria-hidden="true"></i>Маркетплейс</span>
          <span class="form-check form-switch mb-0"><input v-model="marketplace" class="form-check-input" type="checkbox" role="switch"></span>
        </label>
        <div v-if="!marketplace" class="row g-3 mt-0">
          <div v-for="group in contacts" :key="group.key" class="col-md-6">
            <div class="d-flex align-items-center justify-content-between mb-1">
              <span class="fw-semibold">{{ group.title }}</span>
              <button type="button" class="btn btn-link btn-sm p-0 text-decoration-none" :aria-label="group.add" @click="group.values.push('')"><i class="bi bi-plus-lg"></i> Добавить</button>
            </div>
            <div v-for="(_,i) in group.values" :key="i" class="input-group input-group-sm mb-2">
              <PhoneInput v-if="group.key==='phones'" v-model="group.values[i]" class="form-control" :aria-label="'Телефон '+(i+1)" />
              <input v-else type="email" v-model.trim="group.values[i]" class="form-control" placeholder="mail@example.ru" :aria-label="'Почта '+(i+1)">
              <button type="button" class="btn btn-outline-danger" :aria-label="'Удалить контакт '+(i+1)" @click="group.values.splice(i,1)"><i class="bi bi-trash"></i></button>
            </div>
          </div>
        </div>
        <fieldset v-if="!marketplace" class="mt-3 border rounded-3 p-3">
          <legend class="float-none w-auto px-1 fs-6 mb-0">Категории товаров</legend>
          <div class="input-group input-group-sm mb-2">
            <input v-model.trim="newCategory" class="form-control" aria-label="Название новой категории" placeholder="Новая категория" @keydown.enter.prevent="addCategory">
            <button type="button" class="btn btn-outline-secondary" :disabled="!newCategory || loading" @click="addCategory">Добавить</button>
          </div>
          <p v-if="loading" class="small text-secondary mb-0">Загрузка категорий…</p>
          <div v-else-if="categories.length" class="choices">
            <div v-for="cat in categories" :key="cat.ID" class="d-flex align-items-center gap-2 border-bottom py-1">
              <label class="d-flex align-items-center gap-2 flex-grow-1"><input v-model="selected" type="checkbox" class="form-check-input m-0" :value="cat.ID">{{ cat.name }}</label>
              <button type="button" class="btn btn-sm text-danger" :aria-label="'Удалить категорию '+cat.name" @click="removeCategory(cat)"><i class="bi bi-trash"></i></button>
            </div>
          </div>
          <p v-else-if="!error" class="small text-secondary mb-0">Категорий пока нет.</p>
        </fieldset>
      </fieldset>
      <p v-if="error" role="alert" class="alert alert-danger mt-3 mb-0">{{ error }}</p>
    </form>
    <template #footer>
      <button class="btn btn-outline-secondary btn-sm" :disabled="busy" @click="$emit('close')">Отмена</button>
      <button form="supplier-create" class="btn btn-primary btn-sm" :disabled="busy || loading || !name">{{ supplier?'Сохранить':'Создать поставщика' }}</button>
    </template>
  </WorkOrderDialog>
</template>
<script setup>
import {ref,onMounted} from 'vue';
import PhoneInput from '../PhoneInput.vue';
import WorkOrderDialog from './Agreement/WorkOrderDialog.vue';
import api from '../../api';
const emit=defineEmits(['saved','close','categories-changed']);
const props=defineProps({supplier:Object});
const contacts=ref([
  {key:'phones',title:'Общие телефоны',add:'Добавить телефон'},
  {key:'emails',title:'Общая почта',add:'Добавить адрес почты'}
].map(group=>({...group,values:props.supplier?.[group.key]?.length ? [...props.supplier[group.key]] : ['']})));
const marketplace=ref(props.supplier?.marketplace ?? false);
const name=ref(props.supplier?.Name || ''),link=ref(props.supplier?.link || ''),newCategory=ref(''),categories=ref([]),selected=ref((props.supplier?.category_suppliers || []).map(c=>c.ID));
const busy=ref(false),loading=ref(true),error=ref('');
async function load(){
  loading.value=true;
  try{const {data}=await api.get('/suppliers/categoryes');categories.value=(data || []).sort((a,b)=>a.name.localeCompare(b.name,'ru'));}
  catch{error.value='Не удалось загрузить категории.';}finally{loading.value=false;}
}
async function action(callback,message){
  if(busy.value)return;
  busy.value=true;error.value='';
  try{await callback();}catch(err){
    const detail=err.response?.data;
    error.value=typeof detail==='string' && detail.trim() && !detail.includes('<') ? detail.trim() : message;
    if(!err.response)console.error(message,err);
  }finally{busy.value=false;}
}
function addCategory(){
  if(!newCategory.value || loading.value)return;
  return action(async()=>{await api.post('/suppliers/categoryes/create',{name:newCategory.value});newCategory.value='';await load();},'Не удалось добавить категорию.');
}
function removeCategory(cat){
  if(!confirm('Удалить категорию поставщиков «'+cat.name+'»?'))return;
  return action(async()=>{
    await api.delete('/suppliers/categoryes/'+cat.ID);
    categories.value=categories.value.filter(c=>c.ID!==cat.ID);
    selected.value=selected.value.filter(id=>id!==cat.ID);
    emit('categories-changed',cat.ID);
  },'Не удалось удалить категорию.');
}
function save(){
  if(!name.value || loading.value)return;
  return action(async()=>{
    const payload={name:name.value,link:link.value,marketplace:marketplace.value,category_id:marketplace.value?[]:selected.value};
    if(!marketplace.value)for(const group of contacts.value)payload[group.key]=group.values.filter(Boolean);
    if(props.supplier)await api.put('/supplier/'+props.supplier.ID,payload);
    else await api.post('/supplier/create',payload);
    emit('saved');
  },'Не удалось сохранить поставщика.');
}
onMounted(load);
</script>
<style scoped>.choices{max-height:230px;overflow:auto}</style>
