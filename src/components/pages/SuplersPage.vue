<!-- новый код chat: справочник поставщиков в оформлении контактов договора -->
<template>
  <div class="suppliers container-fluid py-3">
    <section class="border rounded-3 bg-white p-3">
      <header class="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <h1 class="h5 fw-semibold mb-0">Поставщики <span class="text-secondary">{{ items.length }}</span></h1>
        <button class="btn btn-primary btn-sm" @click="router.push({name:'suplerCreate'})"><i class="bi bi-plus-lg me-1"></i>Добавить поставщика</button>
      </header>
      <label class="supplier-search mt-3">Поиск по названию и категории
        <input v-model.trim="search" type="search" class="form-control form-control-sm mt-1" placeholder="Название компании или категория">
      </label>
    </section>
    <p v-if="error" class="alert alert-danger mt-3" role="alert">{{ error }} <button class="btn btn-link btn-sm" @click="load">Обновить список</button></p>
    <section class="border rounded-3 bg-white mt-3">
      <p v-if="loading || !visible.length" class="text-secondary m-3" role="status">{{ loading?'Загрузка поставщиков…':error?'Список недоступен.':items.length?'По вашему запросу поставщики не найдены.':'Поставщиков пока нет.' }}</p>
      <div v-else class="table-responsive rounded-3">
        <table class="table align-middle mb-0"><thead><tr><th class="text-center">№</th><th>Поставщик</th><th>Сайт</th><th>Категории товаров</th><th><span class="visually-hidden">Действия</span></th></tr></thead>
          <tbody><tr v-for="(supplier,index) in visible" :key="supplier.ID">
            <td class="text-center text-secondary">{{ index+1 }}</td>
            <td><RouterLink class="fw-semibold" :to="{name:'supplier-detail',params:{id:supplier.ID}}">{{ supplier.Name }}</RouterLink></td>
            <td><a v-if="website(supplier.link)" :href="website(supplier.link)" target="_blank" rel="noopener">{{ supplier.link }}</a><span v-else>{{ supplier.link || '—' }}</span></td>
            <td><span v-if="supplier.marketplace" class="badge text-primary bg-primary-subtle fw-normal"><i class="bi bi-shop me-1"></i>Маркетплейс</span><div v-else-if="supplier.category_suppliers?.length" class="d-flex flex-wrap gap-1"><span v-for="cat in supplier.category_suppliers" :key="cat.ID" class="category">{{ cat.name }}</span></div><span v-else>—</span></td>
            <td class="text-end"><div class="dropdown">
              <button class="btn btn-sm border-0" data-bs-toggle="dropdown" data-bs-config='{"popperConfig":{"strategy":"fixed"}}' aria-expanded="false" :aria-label="'Действия с поставщиком '+supplier.Name"><i class="bi bi-three-dots-vertical"></i></button>
              <ul class="dropdown-menu dropdown-menu-end"><li><button class="dropdown-item text-danger" :disabled="deleting" @click="remove(supplier)">Удалить</button></li></ul>
            </div></td>
          </tr></tbody>
        </table>
      </div>
    </section>
    <SuplerCreatePage v-if="route.query.create==='1'" @close="close" @saved="created" @categories-changed="load"/>
  </div>
</template>
<script setup>
import {computed,onMounted,ref} from 'vue';
import {useRoute,useRouter} from 'vue-router';
import api from '../../api';
import SuplerCreatePage from './SuplerCreatePage.vue';
const route=useRoute(),router=useRouter();
const items=ref([]),search=ref(''),loading=ref(false),deleting=ref(false),error=ref('');
const visible=computed(()=>{
  const query=search.value.toLocaleLowerCase('ru');
  return items.value.filter(s=>[s.Name,...(s.marketplace?['Маркетплейс']:(s.category_suppliers || []).map(c=>c.name))].some(v=>v?.toLocaleLowerCase('ru').includes(query)));
});
function website(value){
  if(!value?.trim())return '';
  try{
    const url=new URL(/^[a-z][a-z\d+.-]*:/i.test(value)?value:'https://'+value);
    return ['http:','https:'].includes(url.protocol)?url.href:'';
  }catch{return '';}
}
let request=0;
async function load(){
  const version=++request;
  loading.value=true;error.value='';
  try{const {data}=await api.get('/suppliers');if(version===request)items.value=data || [];}
  catch{if(version===request)error.value='Не удалось загрузить поставщиков.';}
  finally{if(version===request)loading.value=false;}
}
async function remove(supplier){
  if(deleting.value || !confirm('Удалить поставщика «'+supplier.Name+'»?'))return;
  deleting.value=true;error.value='';
  try{await api.delete('/supplier/delete/'+supplier.ID);await load();}
  catch{error.value='Не удалось удалить поставщика.';}finally{deleting.value=false;}
}
function close(){const query={...route.query};delete query.create;return router.replace({name:'suplers',query});}
async function created(){await close();await load();}
onMounted(load);
</script>
<style scoped>
.suppliers{font-size:14px}.supplier-search{width:min(100%,420px);font-size:13px;font-weight:600}
.table thead th{background:#f8f9fa;font-size:13px;font-weight:600;white-space:nowrap}th,td{padding:.65rem .85rem}td{overflow-wrap:anywhere}tbody tr:last-child td{border-bottom:0}
.category{font-size:12px;background:#f2f4f7;color:#364152;border-radius:20px;padding:2px 8px}
</style>
