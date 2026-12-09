<!-- новый код chat: оформление персональных прав в стиле карточек договора -->
<template>
  <main class="access-page container-fluid py-3">
    <router-link :to="{ name: 'users-all' }" class="small text-decoration-none">
      <i class="bi bi-arrow-left me-1" aria-hidden="true"></i>Пользователи
    </router-link>
    <header class="d-flex align-items-center gap-3 my-3">
      <span class="access-icon"><i class="bi bi-shield-lock" aria-hidden="true"></i></span>
      <div>
        <h1 class="h4 mb-0">Права доступа</h1>
        <div v-if="data" class="mt-1">
          <strong v-if="data.full_name.trim()" class="me-2">{{ data.full_name.trim() }}</strong>
          <span class="text-secondary">Логин · {{ data.login }}</span>
        </div>
      </div>
    </header>

    <div v-if="error" class="alert alert-danger" role="alert">{{ error }}</div>
    <div v-if="saved" class="alert alert-success" role="status">Права сохранены и применены к действующим сессиям.</div>
    <div v-if="loading" role="status">Загрузка…</div>
    <form v-else-if="data" @submit.prevent="save" @change="saved = false">
      <label class="access-policy border rounded-3 mb-3">
        <span>
          <strong class="d-block">Запрещать доступ к новым договорам</strong>
          <small class="text-secondary">Применяется к договорам, созданным после изменения настройки.</small>
        </span>
        <span class="form-check form-switch m-0">
          <input v-model="data.deny_new" class="form-check-input" type="checkbox" role="switch" :disabled="saving">
        </span>
      </label>

      <section class="border rounded-3 overflow-hidden">
        <h2 class="access-heading">
          <i class="bi bi-folder2-open text-primary" aria-hidden="true"></i>Доступ к договорам
        </h2>
        <p v-if="!rows.length" class="text-secondary m-3">Договоров пока нет.</p>
        <article v-for="row in rows" :key="row.agreement_id" class="border-top">
          <div class="agreement-row">
            <label class="agreement-name">
              <input v-model="row.enabled" class="form-check-input m-0 flex-shrink-0" type="checkbox"
                :disabled="saving" @change="toggleAgreement(row)">
              <span>
                <strong class="d-block">{{ row.name }}</strong>
                <small class="text-secondary">{{ row.number }}</small>
              </span>
            </label>
            <button type="button" class="btn btn-sm btn-light border text-nowrap"
              :aria-expanded="row.expanded" :aria-controls="'sections-' + row.agreement_id"
              @click="row.expanded = !row.expanded">
              Разделы <span class="text-secondary">{{ row.enabled ? row.sections.length : 0 }}/{{ data.sections.length }}</span>
              <i :class="['bi', row.expanded ? 'bi-chevron-up' : 'bi-chevron-down']" aria-hidden="true"></i>
            </button>
          </div>
          <div v-if="row.expanded" :id="'sections-' + row.agreement_id" class="section-grid">
            <fieldset v-for="group in sectionGroups" :key="group.title" class="access-group">
              <legend>{{ group.title }}</legend>
              <label v-for="section in group.items" :key="section.key" class="section-option">
                <input v-model="row.sections" class="form-check-input m-0 flex-shrink-0" type="checkbox"
                  :value="section.key" :disabled="!row.enabled || saving">
                <span>{{ section.label }}</span>
              </label>
            </fieldset>
          </div>
        </article>
      </section>
      <div class="d-flex justify-content-end mt-3">
        <button class="btn btn-sm btn-primary" :disabled="saving">{{ saving ? 'Сохранение…' : 'Сохранить права' }}</button>
      </div>
    </form>
  </main>
</template>
<script setup>
// новый код chat: одна транзакция сохранения всех показанных договоров.
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import api from '../../../api';
import { refreshAccess } from '../../../utils/agreementAccess';
const route=useRoute(),data=ref(null),rows=ref([]),loading=ref(false),saving=ref(false),error=ref(''),saved=ref(false);
import { agreementSectionGroups } from '../Agreement/agreementSectionGroups';

// Группы совпадают с настройками договора, названия прав приходят с сервера.
const sectionGroups = computed(() => {
  const sections = new Map((data.value?.sections || []).map(section => [section.key, section]));
  const groups = agreementSectionGroups.map(group => ({
    title: group.title,
    items: group.sections.map(key => sections.get(key)).filter(Boolean),
  }));
  const known = new Set(agreementSectionGroups.flatMap(group => group.sections));
  const other = [...sections.values()].filter(section => !known.has(section.key));
  if (other.length) groups.push({ title: 'Другие разделы', items: other });
  return groups.filter(group => group.items.length);
});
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

<style scoped>
.access-page {
  max-width: 1040px;
  margin-left: 0;
  font-size: 14px;
}
.access-icon {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 10px;
  color: var(--bs-primary);
  background: var(--bs-primary-bg-subtle);
  font-size: 20px;
}
.access-policy, .agreement-row, .agreement-name, .access-heading, .section-option {
  display: flex;
  align-items: center;
  gap: 10px;
}
.access-policy, .agreement-row {
  justify-content: space-between;
  padding: 12px 16px;
}
.agreement-name {
  min-width: 0;
  overflow-wrap: anywhere;
}
.access-heading {
  margin: 0;
  padding: 12px 16px;
  background: var(--bs-tertiary-bg);
  font-size: 15px;
  font-weight: 600;
}
.section-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
  gap: 10px; align-items: start;
  padding: 8px 16px 12px;
  background: var(--bs-tertiary-bg);
}
.section-option {
  padding: 6px 0;
}
.access-group {
  min-width: 0;
  padding: 10px 12px;
  background: var(--bs-body-bg);
  border: 1px solid var(--bs-border-color);
  border-radius: 8px;
}
.access-group legend {
  margin-bottom: 4px;
  font-size: 14px;
  font-weight: 600;
}
</style>
