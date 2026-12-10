<template>
  <section class="border rounded-3 bg-white p-3">
    <h1 class="h5 mb-3 d-flex align-items-center gap-2"><span class="system-icon"><svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="currentColor" class="bi bi-gear" viewBox="0 0 16 16">
  <path d="M8 4.754a3.246 3.246 0 1 0 0 6.492 3.246 3.246 0 0 0 0-6.492M5.754 8a2.246 2.246 0 1 1 4.492 0 2.246 2.246 0 0 1-4.492 0"/>
  <path d="M9.796 1.343c-.527-1.79-3.065-1.79-3.592 0l-.094.319a.873.873 0 0 1-1.255.52l-.292-.16c-1.64-.892-3.433.902-2.54 2.541l.159.292a.873.873 0 0 1-.52 1.255l-.319.094c-1.79.527-1.79 3.065 0 3.592l.319.094a.873.873 0 0 1 .52 1.255l-.16.292c-.892 1.64.901 3.434 2.541 2.54l.292-.159a.873.873 0 0 1 1.255.52l.094.319c.527 1.79 3.065 1.79 3.592 0l.094-.319a.873.873 0 0 1 1.255-.52l.292.16c1.64.893 3.434-.902 2.54-2.541l-.159-.292a.873.873 0 0 1 .52-1.255l.319-.094c1.79-.527 1.79-3.065 0-3.592l-.319-.094a.873.873 0 0 1-.52-1.255l.16-.292c.893-1.64-.902-3.433-2.541-2.54l-.292.159a.873.873 0 0 1-1.255-.52zm-2.633.283c.246-.835 1.428-.835 1.674 0l.094.319a1.873 1.873 0 0 0 2.693 1.115l.291-.16c.764-.415 1.6.42 1.184 1.185l-.159.292a1.873 1.873 0 0 0 1.116 2.692l.318.094c.835.246.835 1.428 0 1.674l-.319.094a1.873 1.873 0 0 0-1.115 2.693l.16.291c.415.764-.42 1.6-1.185 1.184l-.291-.159a1.873 1.873 0 0 0-2.693 1.116l-.094.318c-.246.835-1.428.835-1.674 0l-.094-.319a1.873 1.873 0 0 0-2.692-1.115l-.292.16c-.764.415-1.6-.42-1.184-1.185l.159-.291A1.873 1.873 0 0 0 1.945 8.93l-.319-.094c-.835-.246-.835-1.428 0-1.674l.319-.094A1.873 1.873 0 0 0 3.06 4.377l-.16-.292c-.415-.764.42-1.6 1.185-1.184l.292.159a1.873 1.873 0 0 0 2.692-1.115z"/>
</svg></span>Системы</h1>
    <nav class="nav nav-tabs mb-3" aria-label="Разделы системы">
      <RouterLink class="nav-link d-inline-flex align-items-center gap-2" active-class="active" :to="{name:'system-notifications'}"><svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" width="15" height="15" fill="currentColor" class="bi bi-bell" viewBox="0 0 16 16">
  <path d="M8 16a2 2 0 0 0 2-2H6a2 2 0 0 0 2 2M8 1.918l-.797.161A4 4 0 0 0 4 6c0 .628-.134 2.197-.459 3.742-.16.767-.376 1.566-.663 2.258h10.244c-.287-.692-.502-1.49-.663-2.258C12.134 8.197 12 6.628 12 6a4 4 0 0 0-3.203-3.92zM14.22 12c.223.447.481.801.78 1H1c.299-.199.557-.553.78-1C2.68 10.2 3 6.88 3 6c0-2.42 1.72-4.44 4.005-4.901a1 1 0 1 1 1.99 0A5 5 0 0 1 13 6c0 .88.32 4.2 1.22 6"/>
</svg>Уведомления</RouterLink>
    </nav>
    <p v-if="error" class="alert alert-danger" role="alert">{{ error }}</p>
    <p v-if="loading" class="text-secondary">Загрузка…</p>
    <form v-else-if="loaded" class="settings" @submit.prevent="save">
      <fieldset :disabled="saving || !canEdit">
        <div class="form-label fw-semibold" id="recipient-label">Получатели системных уведомлений</div>
        <MultiSelect portal plain-selection v-if="canEdit && !saving" v-model="ids" :options="users" :label-key="userLabel" :search-key="userSearchLabel" aria-labelledby="recipient-label" placeholder="Выберите пользователей" search-placeholder="Поиск по ФИО или логину"/>
        <p v-else>{{ users.filter(user=>ids.includes(user.ID)).map(userLabel).join(', ') || 'Нет получателей' }}</p>
        <small v-if="!ids.length" class="text-secondary">Выберите хотя бы одного пользователя, чтобы включить системные уведомления.</small>
        <button v-if="canEdit" class="btn btn-primary btn-sm d-block mt-3" type="submit">{{ saving ? 'Сохранение…' : 'Сохранить' }}</button>
      </fieldset>
      <p v-if="saved" role="status" class="text-success mt-2 mb-0">Настройки сохранены</p>
    </form>
  </section>
</template>

<script setup>
import {onMounted, ref, watch} from 'vue';
import api from '../../api';
import MultiSelect from '../MultiSelect.vue';

const loading=ref(true), loaded=ref(false), saving=ref(false), saved=ref(false), error=ref('');
const users=ref([]), ids=ref([]), canEdit=ref(false);
function userLabel(user){
  const card=user.employee_card;
  const initials=[card?.name,card?.middle_name]
    .map(part=>part?.trim()).filter(Boolean).map(part=>part[0].toLocaleUpperCase('ru')+'.');
  const shortName=[card?.surname?.trim(),...initials].filter(Boolean).join(' ');
  return [shortName,user.login].filter(Boolean).join(' · ');
}
function userSearchLabel(user){
  const card=user.employee_card;
  return [card?.surname,card?.name,card?.middle_name,user.login].filter(Boolean).join(' ');
}
watch(ids,()=>{saved.value=false},{deep:true});
onMounted(async()=>{
  try{
    const [settings,list]=await Promise.all([api.get('/system/notifications'),api.get('/users')]);
    users.value=list.data || [];
    const rule=settings.data.rule;
    ids.value=users.value.filter(user=>rule.all_users || rule.user_ids?.includes(user.ID)).map(user=>user.ID);
    canEdit.value=settings.data.can_edit;
    loaded.value=true;
  }catch{error.value='Не удалось загрузить настройки уведомлений.'}
  finally{loading.value=false}
});
async function save(){
  if(saving.value || !canEdit.value)return;
  saving.value=true;error.value='';saved.value=false;
  try{
    await api.put('/system/notifications',{all_users:users.value.length > 0 && ids.value.length === users.value.length,user_ids:ids.value});
    saved.value=true;
  }catch(e){error.value=e.response?.data || 'Не удалось сохранить настройки.'}
  finally{saving.value=false}
}
</script>

<style scoped>
.system-icon {display:inline-grid;place-items:center;width:36px;height:36px;border-radius:9px;color:var(--bs-primary);background:var(--bs-primary-bg-subtle);}
.settings {max-width:42rem;font-size:13px;}
</style>
