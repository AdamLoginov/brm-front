<template>
    <!-- новый код chat: адаптивная карточка входа -->
    <div class="login-page">
        <section class="login-card" aria-labelledby="login-title">
            <!-- новый код chat: компактный заголовок формы -->
            <h1 id="login-title">Вход в систему</h1>
            <form @submit.prevent="submitForm" :aria-busy="loading">
                <label for="username" class="form-label">Логин</label>
                <input id="username" v-model="fromData.login" name="username" autocomplete="username" required class="form-control mb-3">
                <label for="password" class="form-label">Пароль</label>
                <div class="input-group">
                    <input id="password" v-model="fromData.password" :type="showPassword ? 'text' : 'password'" name="password" autocomplete="current-password" required class="form-control">
                    <button class="btn password-toggle" type="button" :aria-label="showPassword ? 'Скрыть пароль' : 'Показать пароль'" @click="showPassword = !showPassword">
                        <i :class="showPassword ? 'bi bi-eye-slash' : 'bi bi-eye'" aria-hidden="true"></i>
                    </button>
                </div>
                <p v-if="error" class="alert alert-danger small py-2 mt-3 mb-0" role="alert">{{ error }}</p>
                <p v-if="success" class="text-success small mt-3 mb-0" role="status">Вход выполнен</p>
                <button class="btn btn-primary w-100 py-2 mt-4" type="submit" :disabled="loading">
                    <span v-if="loading" class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
                    {{ loading ? 'Входим…' : 'Войти' }}
                </button>
            </form>
        </section>
    </div>
</template>

<script setup>
    import {reactive, ref} from 'vue';
    import api from '../api';
    import router from '../router/index';
    const fromData = reactive({
        login: '',
        password: ''
    });

    const loading = ref(false);
    const showPassword = ref(false); // новый код chat
    const success = ref(false);
    const error = ref(null);

    const submitForm = async () =>{
        if (loading.value) return;
        error.value = null;
        try{
            loading.value = true;

            const res = await api.post('/login', fromData);
            localStorage.setItem('user-token', res.data.token);
            localStorage.setItem('user-id', res.data.user_id);
            getUserHandler(res.data.user_id)
            router.push('home')
            success.value = true;
        }catch(err){
            error.value = err.response?.status === 401 ? 'Проверьте логин и пароль.' : 'Не удалось войти. Повторите попытку.';
        }finally{
            loading.value = false;
        }
    }

    const getUserHandler = async(id) =>{
    try{
        const res = await api.get(`/users/${id}`)
        localStorage.setItem('employee-card-id', res.data.employee_card_id);
        console.log("[User accept] ", res.data)
    }catch(err){
        console.log(err)
    }
    }


</script>

<style scoped>
/* новый код chat: оформление в стиле карточек и бокового меню */
.login-page { min-height: 100dvh; display: grid; place-items: center; padding: 1rem; background: #f5f6f8; }
.login-card { width: min(100%, 400px); padding: clamp(22px, 5vw, 36px); border: 1px solid #dce1e8; border-radius: 16px; background: white; box-shadow: 0 8px 28px #1824340c; }
#login-title { margin: 0 0 20px; color: #141921; font-size: 20px; font-weight: 600; line-height: 1.3; }
.form-label { margin-bottom: 5px; font-size: 14px; font-weight: 600; }
.password-toggle { border-color: var(--bs-border-color); color: var(--bs-secondary-color); }
.password-toggle:hover { background: var(--bs-tertiary-bg); color: var(--bs-primary); }
</style>
