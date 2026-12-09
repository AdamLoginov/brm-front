<!-- --------- новый код chat: единое оформление формы договора -->
<template>
    <div class="container-fluid agreement-form-page">
        <header class="agreement-form-heading">
            <div><h1>Редактировать договор</h1><p>Основные данные, объект и условия выполнения работ</p></div>
            <router-link :to="{name:'agreements'}" class="btn btn-sm btn-outline-secondary"><i class="bi bi-arrow-left me-1" aria-hidden="true"></i>К договорам</router-link>
        </header>
        <div v-if="errorMessage" class="alert alert-danger" role="alert">{{ errorMessage }}</div>
        <div v-if="isLoading" class="alert alert-light border" role="status">Загружаем данные договора…</div>
        <form @submit.prevent="updateAgreementHandler" :aria-busy="isSubmit || isLoading">
            <fieldset :disabled="isSubmit || isLoading || !isLoaded" class="agreement-fields">
                <div class="row g-3">
                    <div class="col-12 col-lg-7">
                        <section class="agreement-form-card h-100">
                            <h2><i class="bi bi-file-earmark-text" aria-hidden="true"></i>Основные данные</h2>
                            <div class="agreement-form-body">
                                <div><label for="agreement-name" class="form-label">Полное наименование договора</label><input id="agreement-name" v-model="formData.name" type="text" class="form-control form-control-sm" placeholder="Текущий ремонт оборудования"></div>
                                <div><label for="agreement-short-name" class="form-label">Краткое наименование договора</label><input id="agreement-short-name" v-model="formData.short_name" type="text" class="form-control form-control-sm" placeholder="ГМЗ (Краснокаменск)"></div>
 <div><label for="agreement-number" class="form-label">Номер договора</label><input id="agreement-number" v-model="formData.number" type="text" class="form-control form-control-sm" placeholder="30-1168-33-77"></div>
                                <!-- новый код chat: самостоятельный реквизит договора -->
                                <div><label for="contract-date" class="form-label">Дата заключения</label><input id="contract-date" v-model="formData.contract_date" type="date" class="form-control form-control-sm"></div>
                            </div>
                        </section>
                    </div>
                    <div class="col-12 col-lg-5">
                        <section class="agreement-form-card h-100">
                            <h2><i class="bi bi-building" aria-hidden="true"></i>Заказчик и объект</h2>
                            <div class="agreement-form-body">
                                <div><label for="agreement-customer" class="form-label">Заказчик</label><input id="agreement-customer" v-model="formData.customer" type="text" class="form-control form-control-sm" placeholder="ПАО «ППГХО»"></div>
                                <div><label for="agreement-address" class="form-label">Месторасположение объекта</label><input id="agreement-address" v-model="formData.address" type="text" class="form-control form-control-sm" placeholder="Каширское шоссе, 51"></div>
                            </div>
                        </section>
                    </div>
                    <div class="col-12">
                        <section class="agreement-form-card">
                            <h2><i class="bi bi-sliders" aria-hidden="true"></i>Условия договора</h2>
                            <div class="agreement-form-body">
                                <div class="row g-3">
                                    <div class="col-12 col-md-4"><div><label for="agreement-price" class="form-label">Стоимость договора, ₽</label><input id="agreement-price" v-model="formData.price" type="number" step="any" class="form-control form-control-sm" placeholder="1000000"></div></div> <!-- новый код chat: сохраняем возможность ввода дробной стоимости -->
                                    <div class="col-12 col-md-4"><div><label for="agreement-date" class="form-label">Срок выполнения работ</label><input id="agreement-date" v-model="formData.date_end" type="date" class="form-control form-control-sm"></div></div>
                                    <!-- новый код chat: переключатель сохраняет прежние строковые значения статуса -->
                                    <div class="col-12 col-md-4">
                                        <div class="form-label">Статус договора</div>
                                        <div class="agreement-switches" :class="{'with-office': canSelectOffice}">
                                            <div class="agreement-status-control" :class="{'is-active':formData.status === 'Активный'}">
                                                <div class="form-check form-switch mb-0">
                                                    <input id="agreement-status" v-model="formData.status" class="form-check-input" type="checkbox" role="switch" true-value="Активный" false-value="Закончен">
                                                    <label for="agreement-status" class="form-check-label">Договор активен</label>
                                                </div>
    <!-- новый код chat: подпись завершённого договора -->
                                                <span class="agreement-status-label">{{ formData.status === 'Активный' ? 'Активный' : 'Завершен' }}</span>
                                            </div>
                                            <label v-if="canSelectOffice" class="agreement-status-control office-control" :class="{'is-active': formData.is_office}">
                                                <span class="form-check form-switch mb-0">
                                                    <input v-model="formData.is_office" class="form-check-input" type="checkbox" role="switch">
                                                    <span class="form-check-label">Офис</span>
                                                </span>
                                            </label>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </section>
                    </div>
                </div>
                <AgreementSectionPicker class="mt-3" v-model="formData.disabled_groups" />
                <div class="agreement-form-footer">
                    <button type="button" class="btn btn-sm btn-outline-secondary" @click="router.push({name:'agreements'})">Отмена</button>
                    <button type="submit" class="btn btn-primary btn-sm px-3"><span v-if="isSubmit" class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>{{ isSubmit ? 'Сохранение…' : 'Сохранить изменения' }}</button>
                </div>
            </fieldset>
        </form>
    </div>
</template>
<!-- --------- конец нового кода chat -->

<script setup>
import AgreementSectionPicker from './AgreementSectionPicker.vue'; // новый код chat: BRM-3
import { onMounted, reactive, ref } from 'vue';
import api from '../../../api';
import { useAgreementOffice } from '../../../utils/agreementOffice'; // новый код chat: BRM-2
import { useRoute, useRouter } from 'vue-router';

const route = useRoute();
const router = useRouter();

// --------- новый код chat: состояние запроса и понятное сообщение об ошибке
const isSubmit = ref(false);
const errorMessage = ref('');
const isLoading = ref(false), isLoaded = ref(false);
const requestError = err => typeof err.response?.data === 'string' && err.response.data.trim()
    ? err.response.data.trim()
    : 'Не удалось сохранить договор. Повторите попытку.';
// --------- конец нового кода chat

const formData = reactive({
    id:         "",
    name:       "",
    short_name: "",
    number:     "",
    customer:   "",
    address:    "",
    price:      0,
    date_end:   "",
    contract_date: "", // новый код chat
        is_office: false, // новый код chat: BRM-2
        disabled_groups: 0,
    status:     "Активный"
});

const {canSelectOffice,refreshOffice}=useAgreementOffice(formData,route.params.id); // новый код chat: BRM-2
const originalOffice = ref(false); // новый код chat: меняем назначение только по явному выбору
const originalGroups = ref(0); // новый код chat: сохраняем параллельный выбор разделов
const getAgreementHandler = async() =>{
    // новый код chat: блокируем форму до загрузки исходных данных
    isLoading.value = true; isLoaded.value = false; errorMessage.value = '';
    try{
        const res = await api.get(`/agreements/${route.params.id}`)

        originalOffice.value = !!res.data.is_office;
        originalGroups.value = res.data.disabled_groups ?? 0;
        formData.disabled_groups = originalGroups.value;
        formData.is_office = originalOffice.value;
        formData.id = res.data.ID
        formData.name = res.data.name
        formData.short_name = res.data.short_name
        formData.number = res.data.number
        formData.contract_date = res.data.contract_date || "" // новый код chat
        formData.customer = res.data.customer
        formData.address = res.data.address
        formData.price = res.data.price
        formData.date_end = res.data.date_end
        formData.status = res.data.status

        isLoaded.value = true; // новый код chat: договор доступен для редактирования
    }catch(err){
        errorMessage.value = 'Не удалось загрузить договор. Обновите страницу и повторите попытку.'; // новый код chat
    } finally {
        isLoading.value = false; // новый код chat
    }
}

// --------- новый код chat: сохранение с блокировкой повторного запроса
const updateAgreementHandler = async() => {
    if (isSubmit.value || isLoading.value || !isLoaded.value) return;
    isSubmit.value = true; errorMessage.value = '';
    try {
        const payload = {...formData};
        if (payload.disabled_groups === originalGroups.value) delete payload.disabled_groups;
        if (!canSelectOffice.value || payload.is_office === originalOffice.value) delete payload.is_office;
        await api.post(`/agreements/update/${route.params.id}`, payload);
        await router.push({name:'agreements'});
    } catch (err) {
        errorMessage.value = requestError(err);
            if(err.response?.status===409) await refreshOffice(); // новый код chat: BRM-2
    } finally {
        isSubmit.value = false;
    }
};
// --------- конец нового кода chat

onMounted(getAgreementHandler);
</script>

<style scoped>
/* --------- новый код chat: адаптивные блоки в стиле карточек сайта */
.agreement-form-page { padding-top: 20px; padding-bottom: 24px; color: #000; font-size: 14px; }
.agreement-form-heading { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; margin-bottom: 20px; }
.agreement-form-heading h1 { font-size: 22px; font-weight: 600; margin: 0 0 6px; }
.agreement-form-heading p { margin: 0; font-size: 13px; color: #495057; }
.agreement-fields { min-width: 0; margin: 0; padding: 0; border: 0; }
.agreement-form-card { background: #fff; border: 1px solid var(--bs-border-color, #dee2e6); border-radius: 12px; overflow: hidden; }
.agreement-form-card h2 { display: flex; gap: 9px; align-items: center; margin: 0; padding: 14px 18px; font-size: 15px; font-weight: 600; background: #f8f9fa; border-bottom: 1px solid var(--bs-border-color, #dee2e6); }
.agreement-form-card h2 i { color: var(--bs-primary); }
.agreement-form-body { display: grid; gap: 16px; padding: 18px; }
.agreement-form-page .form-label { font-size: 13px; font-weight: 600; margin-bottom: 6px; }
.agreement-form-page .form-control, .agreement-form-page .form-select { font-size: 14px; min-height: 36px; border-radius: 6px; }
.agreement-form-page .btn { font-size: 14px; }
.agreement-form-footer { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; margin-top: 18px; padding-top: 16px; border-top: 1px solid var(--bs-border-color, #dee2e6); }
@media (max-width: 575px) {
    .agreement-form-page { padding-top: 12px; }
    .agreement-form-card h2 { padding: 12px; }
    .agreement-form-body { padding: 12px; }
    .agreement-form-heading h1 { font-size: 20px; }
}
/* --------- конец нового кода chat */
/* --------- новый код chat: компактный переключатель статуса в блоке условий */
.agreement-status-control { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; min-height: 36px; padding: 6px 10px; border: 1px solid var(--bs-border-color); border-radius: 6px; background: #f8f9fa; }
.agreement-status-control.is-active { background: #f0f8f3; border-color: #c6e4d1; }
.agreement-status-control .form-check-label { font-size: 13px; cursor: pointer; }
.agreement-status-control .form-check-input { cursor: pointer; }
.agreement-status-control .form-check-input:checked { background-color: var(--bs-success); border-color: var(--bs-success); }
.agreement-status-control .form-check-input:disabled { cursor: default; }
.agreement-status-label { font-size: 11px; border-radius: 50rem; padding: 2px 8px; color: #495057; background: #e9ecef; }
.is-active .agreement-status-label { color: #146c43; background: #d1e7dd; }
/* --------- конец нового кода chat */
.agreement-switches { display: grid; gap: 6px; container-type: inline-size; }
.agreement-switches.with-office { grid-template-columns: minmax(0, 2fr) minmax(90px, 1fr); }
.office-control { margin: 0; cursor: pointer; }
@container (max-width: 290px) {
    .agreement-switches.with-office > .agreement-status-control { grid-column: 1 / -1; }
}
</style>

