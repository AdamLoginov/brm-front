<template>
  <main class="container-fluid users-page py-3">
    <header class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <h1 class="h4 mb-0 d-flex align-items-center gap-2">
        <i class="bi bi-people text-primary bg-primary-subtle rounded-3 p-2 fs-5" aria-hidden="true"></i>Пользователи
      </h1>
      <router-link v-if="employeeRights.manage_users" :to="{ name: 'user-create' }" class="btn btn-primary btn-sm">
        <i class="bi bi-plus-lg me-1" aria-hidden="true"></i>Создать пользователя
      </router-link>
    </header>
    <div v-if="error" class="alert alert-danger py-2" role="alert">{{ error }}</div>
    <section class="users-list border rounded-3 bg-white" aria-label="Список пользователей">
      <div class="user-row list-heading bg-body-tertiary fw-semibold rounded-top-3">
        <span>№</span><span>Логин</span><span>ФИО</span><span>Последняя активность (МСК)</span>
      </div>
      <div v-if="users === null && !error" class="p-3 text-secondary" role="status">Загрузка…</div>
      <div v-if="users?.length === 0" class="p-3 text-secondary">Пользователей пока нет.</div>
      <article v-for="(user, index) in users" :key="user.ID" class="user-row border-top">
        <span class="user-index text-secondary">{{ index + 1 }}</span>
        <strong class="user-login">{{ user.login }}</strong>
        <span class="user-name">
          <router-link v-if="user.employee_card_id && employeeFullName(user.employee_card) && employeeRights.view_employees" :to="{ name: 'employee-card-detail', params: { id: user.employee_card_id } }">
            {{ employeeFullName(user.employee_card) }}
          </router-link>
          <template v-else>{{ employeeFullName(user.employee_card) || '—' }}</template>
        </span>
        <span class="user-activity"><span class="mobile-label">Активность (МСК) · </span>{{ formatLastActivity(user.last_active_at) }}</span>
        <div class="dropdown user-menu">
          <button type="button" class="btn btn-sm btn-link text-dark" data-bs-toggle="dropdown" aria-expanded="false" :aria-label="'Действия пользователя ' + user.login">
            <i class="bi bi-three-dots-vertical" aria-hidden="true"></i>
          </button>
          <ul class="dropdown-menu dropdown-menu-end">
            <li><router-link class="dropdown-item" :to="{ name: 'user-access', params: { id: user.ID } }">Права доступа</router-link></li>
            <li v-if="employeeRights.manage_users"><router-link class="dropdown-item" :to="{ name: 'user-upload', params: { id: user.ID } }">Изменить</router-link></li>
            <li v-if="employeeRights.manage_users"><button type="button" class="dropdown-item text-danger" @click="deleteUserHandler(user.ID)">Удалить</button></li>
          </ul>
        </div>
      </article>
    </section>
  </main>
</template>
<script setup>
import { employeeRights } from '../../../utils/agreementAccess';

import { onMounted, ref } from 'vue';
import api from '../../../api';


const error = ref('');

const users = ref(null);
const employeeFullName = card => [card?.surname, card?.name, card?.middle_name].filter(Boolean).join(' ');
// новый код chat: единый часовой пояс независимо от настроек компьютера
const formatLastActivity = value => {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString('ru-RU', {timeZone:'Europe/Moscow', day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit'});
};


const deleteUserHandler = async(id) => {
    if (!window.confirm('Удалить пользователя?')) return; // новый код chat: подтверждение удаления
    try{
        await api.delete(`/users/delete/${id}`)

        users.value = users.value.filter(item => item.ID !== id)
    }catch(err){
        error.value = 'Не удалось выполнить операцию. Попробуйте ещё раз.'
    }
}

const getAllUsershandler = async() =>{
    try{
        const res = await api.get('/users');
        users.value = res.data;
        
    }catch(err){
        error.value = 'Не удалось выполнить операцию. Попробуйте ещё раз.'
    }
}

onMounted(getAllUsershandler);
</script>

<style scoped>
.users-page { max-width: 1200px; margin-left: 0; font-size: 14px; }
.users-list { container-type: inline-size; }
.user-row { display: grid; grid-template-columns: 2rem minmax(0, 1fr) minmax(0, 1.7fr) minmax(0, 1.3fr) 2rem; gap: 12px; align-items: center; padding: 8px 14px; overflow-wrap: anywhere; }
.list-heading, .user-activity { font-size: 13px; }
.mobile-label { display: none; }
@container (max-width: 640px) {
  .list-heading { display: none; }
  article.user-row { grid-template-columns: auto minmax(0, 1fr) auto; gap: 3px 8px; }
  .user-login { grid-area: 1 / 2; }
  .user-name { grid-area: 2 / 2; }
  .user-activity { grid-area: 3 / 2; color: var(--bs-secondary-color); }
  .user-menu { grid-area: 1 / 3; }
  .mobile-label { display: inline; }
}

</style>

