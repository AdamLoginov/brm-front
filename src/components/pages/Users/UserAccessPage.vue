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
      <section class="border rounded-3 mb-3">
        <h2 class="access-heading"><i class="bi bi-people text-primary" aria-hidden="true"></i>Сотрудники</h2>
        <div class="p-3">
          <label class="form-check form-switch">
            <input v-model="rights.view_employees" class="form-check-input" role="switch" type="checkbox" :disabled="locked" @change="updateDependencies">
            Доступ к сотрудникам · {{ rights.view_employees ? 'Да' : 'Нет' }}
          </label>
          <div v-if="rights.view_employees" class="ms-2 ps-3 border-start">
            <label v-for="option in employeeActions" :key="option.key" class="form-check form-switch">
              <input v-model="rights[option.key]" class="form-check-input" role="switch" type="checkbox" :disabled="locked" @change="updateDependencies">
              {{ option.label }}
              <small v-if="option.key === 'edit_employees'" class="d-block text-secondary">Создание, редактирование и удаление карточек сотрудников</small>
            </label>

          </div>
        </div>
      </section>
      <section class="border rounded-3 mb-3">
        <h2 class="access-heading"><i class="bi bi-person-gear text-primary" aria-hidden="true"></i>Пользователи</h2>
        <div class="p-3">
          <label class="form-check form-switch">
            <input v-model="rights.manage_users" @change="updateDependencies" class="form-check-input" role="switch" type="checkbox" :disabled="locked">
            Изменять список пользователей
            <small class="d-block text-secondary">Создание, редактирование и удаление учётных записей</small>
          </label>
          <div v-if="rights.manage_users" class="ms-2 ps-3 border-start">
            <label class="form-check form-switch mb-0">
              <input v-model="rights.manage_access" class="form-check-input" role="switch" type="checkbox" :disabled="locked">
              Редактировать права доступа пользователей
            </label>
          </div>
        </div>
      </section>
      <section class="border rounded-3 mb-3">
        <h2 class="access-heading"><i class="bi bi-calculator text-primary" aria-hidden="true"></i>Начисления</h2>
        <div class="p-3">
          <label class="form-check form-switch">
            <input v-model="rights.edit_shift_rates" class="form-check-input" role="switch" type="checkbox" :disabled="locked">
            Назначать и изменять ставку за смену
          </label>
          <label class="form-check form-switch mb-0">
            <input v-model="rights.approve_payments" class="form-check-input" role="switch" type="checkbox" :disabled="locked">
            Согласовывать выплаты
            <small class="d-block text-secondary">Согласование и отмена согласования по одному или нескольким сотрудникам</small>
          </label>
        </div>
      </section>
      <section class="border rounded-3 overflow-hidden">
        <h2 class="access-heading"><i class="bi bi-calendar3 text-primary"></i>Платёжный календарь</h2>
        <div class="row g-2 p-3">
          <div v-for="(label,key) in calendarRights" :key="key" class="col-md-6">
            <label class="form-check form-switch mb-0">
              <input v-model="rights[key]" class="form-check-input" role="switch" type="checkbox" :disabled="locked">{{ label }}
            </label>
          </div>
        </div>
      </section>
      <section class="border rounded-3 overflow-hidden">
        <h2 class="access-heading">
          <i class="bi bi-folder2-open text-primary" aria-hidden="true"></i>Доступ к договорам
        </h2>
        <label class="access-policy form-check form-switch mb-0">
          <input v-model="data.deny_new" class="form-check-input" type="checkbox" role="switch" :disabled="locked">
          Запрещать доступ к новым договорам
        </label>
        <p v-if="!rows.length" class="text-secondary m-3">Договоров пока нет.</p>
        <article v-for="row in rows" :key="row.agreement_id" class="border-top">
          <div class="agreement-row">
            <label class="agreement-name form-switch">
              <input v-model="row.enabled" class="form-check-input m-0 flex-shrink-0" type="checkbox" role="switch"
                :disabled="locked" @change="toggleAgreement(row)">
              <span class="agreement-caption">
                <span class="fw-semibold">{{ row.name }}</span>
                <span v-if="row.number" class="text-secondary">{{ row.number }}</span>
              </span>
            </label>
            <button type="button" class="btn btn-sm agreement-toggle"
              :aria-label="'Разделы договора ' + row.name + ', доступно ' + (row.enabled ? row.sections.length : 0) + ' из ' + data.sections.length"
              :aria-expanded="row.expanded" :aria-controls="'sections-' + row.agreement_id"
              @click="row.expanded = !row.expanded">
              <span class="d-none d-sm-inline">Разделы</span>
              <span>{{ row.enabled ? row.sections.length : 0 }}/{{ data.sections.length }}</span>
              <i :class="['bi', row.expanded ? 'bi-chevron-up' : 'bi-chevron-down']" aria-hidden="true"></i>
            </button>
          </div>
          <div v-if="row.expanded" :id="'sections-' + row.agreement_id" class="section-grid">
            <fieldset v-for="group in sectionGroups" :key="group.title" class="access-group">
              <legend>{{ group.title }}</legend>
              <label v-for="section in group.items" :key="section.key" class="section-option">
                <input v-model="row.sections" class="form-check-input m-0 flex-shrink-0" type="checkbox"
                  :value="section.key" :disabled="!row.enabled || locked">
                <span>{{ section.label }}</span>
              </label>
            </fieldset>
          </div>
        </article>
      </section>
      <div v-if="canManage" class="d-flex justify-content-end mt-3">
        <button class="btn btn-sm btn-primary" :disabled="locked">{{ saving ? 'Сохранение…' : 'Сохранить права' }}</button>
      </div>
    </form>
  </main>
</template>
<script setup>
// новый код chat: одна транзакция сохранения всех показанных договоров.
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import api from '../../../api';
import { employeeRights, refreshAccess } from '../../../utils/agreementAccess';
const route=useRoute(),data=ref(null),rows=ref([]),loading=ref(false),saving=ref(false),error=ref(''),saved=ref(false);
import { agreementSectionGroups } from '../Agreement/agreementSectionGroups';

// Группы совпадают с настройками договора, названия прав приходят с сервера.
const calendarRights = {"calendar_view":"Просмотр календаря","calendar_create":"Создание операций","calendar_edit":"Редактирование операций","calendar_delete":"Удаление операций","calendar_pay":"Исполнение платежей","calendar_repeat":"Регулярные платежи","calendar_manage":"Счета и финансовые статьи","calendar_balance":"Общий баланс организации"}
const rights = computed(() => data.value?.employee_permissions);
const employeeActions = [
  { key: 'edit_employees', label: 'Изменять список сотрудников' },
  { key: 'view_employee_salary', label: 'Видеть ставку и официальную зарплату' },
];
const canManage = computed(() => employeeRights.value.manage_users && employeeRights.value.manage_access);
const locked = computed(() => saving.value || !canManage.value);
function updateDependencies() {
  if (!rights.value.view_employees) {
    for (const option of employeeActions) rights.value[option.key] = false;
  }
  if (!rights.value.manage_users) rights.value.manage_access = false;
}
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
 const response=await api.get(`/users/${route.params.id}/access`);data.value=response.data;updateDependencies();
 rows.value=data.value.agreements.map(a=>({...a,enabled:!!data.value.grants[a.agreement_id]?.[''],sections:data.value.sections.filter(s=>data.value.grants[a.agreement_id]?.[s.key]).map(s=>s.key),expanded:false}));
}catch{error.value='Не удалось загрузить права доступа.';}finally{loading.value=false;}}
function toggleAgreement(row){if(row.enabled&&!row.sections.length)row.sections=data.value.sections.map(s=>s.key);saved.value=false;}
async function save(){if(locked.value)return;saving.value=true;error.value='';saved.value=false;try{
 await api.put(`/users/${route.params.id}/access`,{deny_new:data.value.deny_new,employee_permissions:rights.value,agreements:rows.value.map(({agreement_id,enabled,sections})=>({agreement_id,enabled,sections}))});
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
.agreement-row, .agreement-name, .access-heading, .section-option, .agreement-toggle {
  display: flex;
  align-items: center;
  gap: 10px;
}
.access-policy {
  padding: 10px 16px 10px calc(16px + 2.5em);
}
.agreement-row {
  justify-content: space-between;
  padding: 7px 12px 7px 16px;
  font-size: 13px;
}
.agreement-name {
  padding: 0;
  font-size: 14px;
  min-width: 0;
  overflow-wrap: anywhere;
}
.agreement-caption {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 10px;
  font-size: 13px;
}
.agreement-toggle {
  flex-shrink: 0;
  font-size: 13px;
  color: var(--bs-secondary);
  font-variant-numeric: tabular-nums;
}
.agreement-toggle:hover, .agreement-toggle[aria-expanded="true"] {
  background: var(--bs-primary-bg-subtle);
  color: var(--bs-primary);
}
.agreement-toggle:focus-visible { outline: 2px solid var(--bs-primary); }
.access-heading {
  margin: 0;
  padding: 12px 16px;
  background: var(--bs-tertiary-bg);
  font-size: 15px;
  font-weight: 600;
}
.section-grid {
  margin: 0 16px 10px 30px;
  padding-left: 16px;
  border-left: 1px solid var(--bs-border-color);
  font-size: 13px;
}
.access-group {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 175px), 1fr));
  gap: 4px 12px;
  padding: 6px 0;
}
.access-group + .access-group { border-top: 1px solid var(--bs-border-color); }
.access-group legend {
  float: none;
  padding-top: 6px;
  margin: 0;
  font-size: inherit;
  font-weight: 600;
}
.section-option { gap: 7px; min-height: 26px; }
.section-option:has(:disabled) { color: var(--bs-secondary); }
@media (max-width: 575px) {
  .section-grid { margin-left: 16px; padding-left: 12px; }
  .section-option { min-height: 34px; }
}
</style>
