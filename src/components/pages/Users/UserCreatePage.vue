<template>
  <main class="container-fluid create-page py-3">
    <router-link class="small text-decoration-none" :to="{ name: 'users-all' }">
      <i class="bi bi-arrow-left me-1" aria-hidden="true"></i>Пользователи
    </router-link>
    <h1 class="h4 d-flex align-items-center gap-2 my-3">
      <i class="bi bi-person-plus text-primary bg-primary-subtle rounded-3 p-2 fs-5" aria-hidden="true"></i>Создать пользователя
    </h1>
    <form class="border rounded-3 bg-white" @submit.prevent="postUserHanlder" @input="message = ''">
      <h2 class="form-heading bg-body-tertiary border-bottom rounded-top-3">
        <i class="bi bi-person-badge me-2 text-primary" aria-hidden="true"></i>Учётная запись
      </h2>
      <div class="row g-3 m-0 px-2 pb-3">
        <div class="col-12 col-sm-6">
          <label for="user-login" class="form-label">Логин</label>
          <input id="user-login" v-model="formData.login" class="form-control form-control-sm" autocomplete="off">
        </div>
        <div class="col-12 col-sm-6">
          <label for="user-password" class="form-label">Пароль</label>
          <input id="user-password" v-model="formData.password" type="password" class="form-control form-control-sm" autocomplete="new-password">
        </div>
        <div class="col-12">
          <label for="user-employee" class="form-label">Сотрудник</label>
          <select id="user-employee" v-model="formData.employee_card_id" class="form-select form-select-sm">
            <option :value="0">Сотрудник не выбран</option>
            <option v-for="employee in employees" :key="employee.ID" :value="employee.ID">{{ employee.surname }} {{ employee.name }} {{ employee.middle_name }}</option>
          </select>
        </div>
      </div>
      <div v-if="error || message" class="mx-3 alert py-2" :class="error ? 'alert-danger' : 'alert-success'" role="status">{{ error || message }}</div>
      <footer class="border-top p-3 d-flex justify-content-end gap-2">
        <router-link class="btn btn-sm btn-outline-secondary" :to="{ name: 'users-all' }">Отмена</router-link>
        <button class="btn btn-sm btn-primary" :disabled="saving">{{ saving ? 'Создание…' : 'Создать' }}</button>
      </footer>
    </form>
  </main>
</template>
<script setup>
import { onMounted, reactive, ref } from 'vue';
import api from '../../../api';

const formData = reactive({
    login: "",
    password: "",
    employee_card_id: 0
});

const employees = ref([]);
const saving = ref(false), error = ref(''), message = ref('');

const postUserHanlder = async() =>{
    if (saving.value) return;
    saving.value = true;
    error.value = '';
    message.value = '';
    try{
        await api.post('/users/create', formData)

        formData.login = ""
        formData.password = ""
        formData.employee_card_id = 0
        message.value = 'Пользователь создан.';
    }catch(err){
        error.value = 'Не удалось создать пользователя.';
    } finally { saving.value = false; }
}

async function loadEmployees() {
    try {
        employees.value = (await api.get('/employee-options')).data;
    } catch {
        error.value = 'Не удалось загрузить список сотрудников.';
    }
}
onMounted(loadEmployees);
</script>
<style scoped>
.create-page { max-width: 760px; margin-left: 0; font-size: 14px; }
.form-heading { font-size: 15px; font-weight: 600; margin: 0; padding: 12px 16px; }
.form-label { font-size: 13px; font-weight: 600; }
</style>