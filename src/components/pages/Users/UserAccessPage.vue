<!-- --------- новый код chat: права выбранного пользователя на договоры и разделы. -->
<template>
 <div class="container-fluid py-3" style="max-width:1100px">
  <router-link :to="{name:'users-all'}">← Пользователи</router-link>
  <h4 class="mt-3">Права доступа</h4>
  <div v-if="error" class="alert alert-danger" role="alert">{{ error }}</div>
  <div v-if="saved" class="alert alert-success" role="status">Права сохранены и применены к действующим сессиям.</div>
  <div v-if="loading" role="status">Загрузка…</div>
  <form v-else-if="data" @submit.prevent="save">
   <div class="card p-3 mb-3"><div><strong>Логин:</strong> {{ data.login }}</div><div><strong>ФИО:</strong> {{ data.full_name.trim() || '—' }}</div></div>
   <label class="form-check mb-1"><input class="form-check-input" type="checkbox" v-model="data.deny_new" :disabled="saving"><span class="form-check-label">Запрещать доступ к новым договорам</span></label>
   <p class="text-secondary small mb-3">Применяется только к договорам, созданным после изменения настройки. Права на существующие договоры сохраняются.</p>
   <div v-if="!rows.length" class="text-secondary mb-3">Договоров пока нет.</div>
   <div v-for="row in rows" :key="row.agreement_id" class="card mb-2">
    <div class="d-flex align-items-center gap-2 p-3">
     <input :id="`agreement-${row.agreement_id}`" class="form-check-input mt-0" type="checkbox" v-model="row.enabled" :disabled="saving" @change="toggleAgreement(row)">
     <label :for="`agreement-${row.agreement_id}`" class="flex-grow-1">{{ row.name }} <span class="text-secondary">{{ row.number }}</span></label>
     <button class="btn btn-sm btn-outline-secondary" type="button" :aria-expanded="row.expanded" :aria-controls="`sections-${row.agreement_id}`" @click="row.expanded=!row.expanded">Разделы {{ row.sections.length }}/{{ data.sections.length }} <i :class="['bi',row.expanded?'bi-chevron-up':'bi-chevron-down']"></i></button>
    </div>
    <div v-show="row.expanded" :id="`sections-${row.agreement_id}`" class="border-top p-3">
     <div class="row g-2"><label v-for="section in data.sections" :key="section.key" class="col-12 col-md-6"><input class="form-check-input me-2" type="checkbox" :value="section.key" v-model="row.sections" :disabled="!row.enabled || saving">{{ section.label }}</label></div>
    </div>
   </div>
   <button class="btn btn-primary mt-3" :disabled="saving">{{ saving?'Сохранение…':'Сохранить' }}</button>
  </form>
 </div>
</template>
<script setup>
// новый код chat: одна транзакция сохранения всех показанных договоров.
import { ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import api from '../../../api';
import { refreshAccess } from '../../../utils/agreementAccess';
const route=useRoute(),data=ref(null),rows=ref([]),loading=ref(false),saving=ref(false),error=ref(''),saved=ref(false);
async function load(){loading.value=true;error.value='';saved.value=false;data.value=null;try{
 const response=await api.get(`/users/${route.params.id}/access`);data.value=response.data;
 rows.value=data.value.agreements.map(a=>({...a,enabled:!!data.value.grants[a.agreement_id]?.[''],sections:data.value.sections.filter(s=>data.value.grants[a.agreement_id]?.[s.key]).map(s=>s.key),expanded:false}));
}catch{error.value='Не удалось загрузить права доступа.';}finally{loading.value=false;}}
function toggleAgreement(row){if(row.enabled&&!row.sections.length)row.sections=data.value.sections.map(s=>s.key);saved.value=false;}
async function save(){saving.value=true;error.value='';saved.value=false;try{
 await api.put(`/users/${route.params.id}/access`,{deny_new:data.value.deny_new,agreements:rows.value.map(({agreement_id,enabled,sections})=>({agreement_id,enabled,sections}))});
 saved.value=true;await refreshAccess();
}catch(e){error.value=typeof e.response?.data==='string'?e.response.data:'Не удалось сохранить права.';}finally{saving.value=false;}}
watch(()=>route.params.id,load,{immediate:true});
</script>
<!-- --------- конец нового кода chat -->
