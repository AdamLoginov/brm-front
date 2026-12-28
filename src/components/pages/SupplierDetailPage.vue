<!-- новый код chat: карточка компании и контактные лица поставщика -->
<template>
  <div class="supplier-page container-fluid py-3">
    <RouterLink class="back-link" :to="{name:'suplers'}"><i class="bi bi-arrow-left" aria-hidden="true"></i> К поставщикам</RouterLink>
    <p v-if="loading" class="p-3 text-secondary" role="status">Загрузка поставщика…</p>
    <div v-if="error" class="alert alert-danger mt-2" role="alert">{{ error }}
      <button v-if="!supplier" class="btn btn-link btn-sm" @click="load">Повторить загрузку</button>
    </div>
    <template v-if="supplier">
      <section class="panel p-3">
        <header class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3"><h1 class="h5 fw-semibold mb-0">{{ supplier.Name }}</h1>
          <button class="btn btn-outline-primary btn-sm" @click="editingSupplier=true">Редактировать</button></header>
        <dl class="company-info mb-0">
          <div><dt>Сайт</dt><dd><a v-if="siteUrl" :href="siteUrl" target="_blank" rel="noopener">{{ supplier.link }}</a><span v-else>{{ supplier.link || '—' }}</span></dd></div>
          <div v-if="!supplier.marketplace"><dt>Категории товаров</dt><dd class="d-flex flex-wrap gap-1">
            <span v-for="category in supplier.category_suppliers" :key="category.ID" class="category">{{ category.name }}</span>
            <span v-if="!supplier.category_suppliers?.length">—</span>
          </dd></div>
        </dl>
      </section>
      <section v-if="!supplier.marketplace" class="panel mt-3">
        <header class="d-flex align-items-center justify-content-between flex-wrap gap-2 p-3">
          <h2 class="h6 fw-semibold mb-0">Контактные лица <span class="text-secondary">{{ managers.length }}</span></h2>
          <button class="btn btn-primary btn-sm" @click="router.replace({query:{...route.query,manager:'new'}})"><i class="bi bi-plus-lg me-1" aria-hidden="true"></i>Добавить менеджера</button>
        </header>
        <p v-if="!managers.length" class="border-top p-3 mb-0 text-secondary">Контактных лиц пока нет.</p>
        <!-- новый код chat: самостоятельные карточки контактных лиц -->
        <div v-else class="manager-grid">
          <article v-for="manager in managers" :key="manager.ID" class="manager-card">
            <header class="manager-header">
              <span class="initials" aria-hidden="true">{{ initials(manager.full_name) }}</span>
              <div><h3>{{ manager.full_name || 'Без имени' }}</h3><div v-if="manager.position" class="small text-secondary text-break">{{ manager.position }}</div></div>
              <div class="dropdown">
                <button type="button" class="btn btn-sm border-0" data-bs-toggle="dropdown" data-bs-config='{"popperConfig":{"strategy":"fixed"}}' aria-expanded="false" :aria-label="'Действия: '+manager.full_name"><i class="bi bi-three-dots-vertical"></i></button>
                <ul class="dropdown-menu dropdown-menu-end"><li><button class="dropdown-item" @click="router.replace({query:{...route.query,manager:String(manager.ID)}})">Изменить</button></li><li><button class="dropdown-item text-danger" :disabled="deleting" @click="remove(manager)">Удалить</button></li></ul>
              </div>
            </header>
            <dl class="manager-contacts">
              <div v-for="(label,field) in {phone_number:'Телефон',email:'Email'}" :key="field">
                <dt>{{ label }}</dt><dd><button v-if="manager[field]" class="copy" type="button" :aria-label="'Скопировать '+manager[field]" @click="copy(manager[field])">{{ manager[field] }} <i class="bi bi-copy" aria-hidden="true"></i></button><span v-else>—</span></dd>
              </div>
              <div v-if="manager.comment"><dt>Комментарий</dt><dd class="manager-comment">{{ manager.comment }}</dd></div>
            </dl>
          </article>
        </div>
      </section>
      <!-- новый код chat: изменение реквизитов и карточек на странице компании -->
      <section class="panel mt-3">
        <h2 class="h6 fw-semibold d-flex gap-2 align-items-center p-3 mb-0">
          <i class="bi bi-clock-history text-primary"></i>История заказов
          <span class="badge rounded-pill bg-primary-subtle text-primary">{{ supplier.orders?.length || 0 }}</span>
        </h2>
        <div v-if="supplier.orders?.length" class="table-responsive">
          <table class="table table-sm align-middle mb-0">
            <thead class="table-light"><tr><th class="ps-3">Заказ</th><th>Договор</th><th>Позиции</th><th>Получатель</th><th>Доставка</th><th>Оплата</th></tr></thead>
            <tbody><tr v-for="order in supplier.orders" :key="order.ID">
              <td class="ps-3 text-nowrap">№ {{ order.ID }}<small class="d-block text-secondary">{{ new Date(order.CreatedAt).toLocaleDateString('ru-RU') }}</small></td>
              <td>{{ order.Agreement }}</td>
              <td class="text-break">
                <div v-for="(item,i) in order.Items" :key="i">{{ item.Name }} · {{ item.Quantity }} {{ item.Unit }}
                  <span v-if="item.Received" class="badge bg-success-subtle text-success">Получено</span>
                </div>
                <small class="text-secondary">{{ order.Comment || order.Message }}</small>
              </td>
              <td>{{ order.Recipient || '—' }}</td>
              <td>
                <template v-if="order.Items?.some(item=>item.DeliveryDate)">
                  <div v-for="(item,i) in order.Items" :key="i">{{ item.DeliveryDate?.split('-').reverse().join('.') || '—' }}</div>
                </template>
                <template v-else>{{ order.DeliveryDate?.split('-').reverse().join('.') || '—' }}</template>
              </td>
              <td class="pe-3"><span class="badge" :class="order.IsPaid?'text-bg-primary':'text-bg-light'">{{ order.IsPaid?'Оплачено':'Не оплачен' }}</span></td>
            </tr></tbody>
          </table>
        </div>
        <p v-else class="px-3 text-secondary">Нет доступных заказов</p>
      </section>
      <ManagerCardCreatePage v-if="!supplier.marketplace && (route.query.manager==='new' || editedManager)" :key="supplier.ID+'-'+route.query.manager" :supplier="supplier" :manager="editedManager" @close="closeManager" @saved="managerCreated"/>
      <SuplerCreatePage v-if="editingSupplier" :supplier="supplier" @close="editingSupplier=false" @saved="supplierSaved" @categories-changed="id=>supplier.category_suppliers=(supplier.category_suppliers || []).filter(c=>c.ID!==id)"/>
    </template>
    <div v-if="notice" role="status" class="copy-notice" :class="copyFailed?'text-danger':'text-success'">{{ notice }}</div>
  </div>
</template>
<script setup>
import {computed,onBeforeUnmount,ref,watch} from 'vue';
import {useRoute,useRouter} from 'vue-router';
import ManagerCardCreatePage from './ManagerCardCreatePage.vue';
import SuplerCreatePage from './SuplerCreatePage.vue';
import api from '../../api';

const route=useRoute(),supplier=ref(null),loading=ref(true),error=ref(''),deleting=ref(false);
const managers=computed(()=>supplier.value?.manager_cards || []);
const editedManager=computed(()=>managers.value.find(m=>String(m.ID)===route.query.manager));
const editingSupplier=ref(false);
async function supplierSaved(){editingSupplier.value=false;await load();}
const router=useRouter();
const initials=name=>(name || '').trim().split(/\s+/).slice(0,2).map(part=>part.charAt(0)).join('').toLocaleUpperCase('ru') || '—';
function closeManager(){
  const query={...route.query};
  delete query.manager;
  return router.replace({query});
}
async function managerCreated(){
  await closeManager();
  await load();
}
const siteUrl=computed(()=>{
  const value=supplier.value?.link?.trim();
  if(!value)return '';
  try{
    const url=new URL(/^[a-z][a-z\d+.-]*:/i.test(value)?value:'https://'+value);
    return ['https:','http:'].includes(url.protocol)?url.href:'';
  }catch{return '';}
});
let version=0;
async function load(){
  editingSupplier.value=false;
  const request=++version;
  loading.value=true;supplier.value=null;error.value='';
  try{const {data}=await api.get('/suppliers/detail/'+route.params.id);if(request===version)supplier.value=data;}
  catch{if(request===version)error.value='Не удалось загрузить карточку поставщика.';}
  finally{if(request===version)loading.value=false;}
}
watch(()=>route.params.id,load,{immediate:true});
async function remove(manager){
  if(deleting.value || !confirm('Удалить контактное лицо «'+manager.full_name+'»?'))return;
  const request=version;
  deleting.value=true;error.value='';
  try{
    await api.delete('/supplier/manager/delete/'+manager.ID);
    if(request===version)supplier.value.manager_cards=managers.value.filter(item=>item.ID!==manager.ID);
  }catch{if(request===version)error.value='Не удалось удалить контактное лицо.';}
  finally{deleting.value=false;}
}
const notice=ref(''),copyFailed=ref(false);
let timer;
async function copy(value){
  try{
    if(window.isSecureContext && navigator.clipboard?.writeText)await navigator.clipboard.writeText(value);
    else{
      const previous=document.activeElement,field=document.createElement('textarea');
      field.style.cssText='position:fixed;left:-9999px';field.value=value;document.body.appendChild(field);
      try{field.select();if(!document.execCommand('copy'))throw Error();}
      finally{field.remove();previous?.focus();}
    }
    notice.value='Скопировано: '+value;copyFailed.value=false;
  }catch{notice.value='Не удалось скопировать. Выделите значение и скопируйте вручную.';copyFailed.value=true;}
  clearTimeout(timer);timer=setTimeout(()=>{notice.value='';},3000);
}
onBeforeUnmount(()=>{version++;clearTimeout(timer);});
</script>
<style scoped>
.supplier-page{font-size:14px}.back-link{display:inline-block;margin-bottom:12px;color:var(--bs-secondary-color);text-decoration:none}.back-link:hover{color:var(--bs-primary)}
.panel{border:1px solid var(--bs-border-color);border-radius:.5rem;background:white}
.company-info{display:flex;flex-wrap:wrap;gap:12px 40px;border-top:1px solid var(--bs-border-color);padding-top:12px}
dt{font-size:12px;color:var(--bs-secondary-color);margin-bottom:3px}dd{margin:0;overflow-wrap:anywhere}
.category{font-size:12px;background:#f2f4f7;color:#364152;border-radius:20px;padding:2px 8px}
.manager-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,270px),1fr));gap:12px;padding:0 1rem 1rem}
.manager-card{min-width:0;border:1px solid var(--bs-border-color);border-radius:12px;background:white}
.manager-header{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:center;padding:12px;background:#f6f8fb;border-radius:12px 12px 0 0}
.manager-header h3{margin:0;font-size:15px;font-weight:600;overflow-wrap:anywhere}
.initials{display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:#e3ecfb;color:#28538b;font-weight:700}
.manager-contacts{display:grid;gap:8px;margin:0;padding:12px 14px}
.manager-comment{white-space:pre-line}
@media(max-width:575px){.manager-grid{grid-template-columns:1fr}}
.copy{border:0;background:transparent;text-align:left;padding:0;color:inherit;overflow-wrap:anywhere}.copy i{font-size:11px;color:var(--bs-secondary-color)}.copy:hover{color:var(--bs-primary)}
.copy-notice{position:fixed;bottom:18px;right:18px;max-width:calc(100vw - 36px);background:white;border:1px solid var(--bs-border-color);border-radius:8px;padding:9px 14px;box-shadow:0 4px 16px #18243418;z-index:1080}
</style>
