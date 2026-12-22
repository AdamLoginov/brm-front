<script setup>
import {computed, onMounted, ref} from 'vue'
import api from '../../api'
import {employeeRights} from '../../utils/agreementAccess'
import Modal from './PaymentCalendar/Modal.vue'

const company = ref(null)
const draft = ref(null)
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const saved = ref(false)
const canEdit = computed(() => employeeRights.value.manage_users && employeeRights.value.manage_access)
const labels = {
    "Name": "Краткое наименование",
    "FullName": "Полное наименование",
    "Director": "Руководитель",
    "Position": "Должность",
    "INN": "ИНН",
    "KPP": "КПП",
    "OGRN": "ОГРН",
    "OKPO": "ОКПО",
    "LegalAddress": "Юридический адрес",
    "PostalAddress": "Почтовый адрес",
    "Phone": "Телефон",
    "Email": "Электронная почта",
    "Bank": "Банк",
    "BIK": "БИК",
    "Account": "Расчётный счёт",
    "Correspondent": "Корреспондентский счёт"
}
const sizes = {INN:10, KPP:9, OGRN:13, OKPO:8, BIK:9, Account:20, Correspondent:20}
const sections = [
    {title:'Общие сведения', icon:'building', keys:['Name','FullName','Director','Position']},
    {title:'Регистрационные данные', icon:'file-earmark-text', keys:['INN','KPP','OGRN','OKPO']},
    {title:'Адреса и контакты', icon:'geo-alt', keys:['LegalAddress','PostalAddress','Phone','Email']},
    {title:'Банковские реквизиты', icon:'bank', keys:['Bank','BIK','Account','Correspondent']}
]
async function load() {
    loading.value = true
    error.value = ''
    try {
        company.value = (await api.get('/company')).data
    } catch {
        error.value = 'Не удалось загрузить данные компании.'
    } finally {
        loading.value = false
    }
}
function edit() {
    saved.value = false
    draft.value = {...company.value}
}
function close() {
    if (saving.value) return
    draft.value = null
    error.value = ''
}
async function save() {
    if (!canEdit.value || saving.value) return
    saving.value = true
    error.value = ''
    try {
        company.value = (await api.put('/company',draft.value)).data
        saved.value = true
        draft.value = null
    } catch (e) {
        error.value = typeof e.response?.data === 'string' ? e.response.data : 'Не удалось сохранить данные компании.'
    } finally {
        saving.value = false
    }
}
onMounted(load)
</script>

<template>
    <main class="company container-fluid py-3">
        <h1 class="fs-5 fw-semibold mb-3">Компания</h1>
        <div v-if="loading" class="text-secondary" role="status">Загрузка…</div>
        <div v-else-if="error && !draft" class="alert alert-danger" role="alert">
            {{ error }} <button class="btn btn-sm btn-outline-danger" @click="load">Повторить</button>
        </div>
        <article v-if="company" class="border rounded-3 bg-white overflow-hidden">
            <header class="p-3 d-flex align-items-center flex-wrap gap-3 border-bottom">
                <i class="bi bi-buildings text-primary bg-primary-subtle p-2 rounded-3 fs-5 lh-1"></i>
                <div class="identity">
                    <h2 class="fw-semibold fs-6 mb-0">{{ company.Name }}</h2>
                    <div v-if="company.FullName" class="text-secondary mt-1">{{ company.FullName }}</div>
                </div>
                <span v-if="saved" role="status" class="text-success"><i class="bi bi-check2"></i> Сохранено</span>
                <button v-if="canEdit" class="btn btn-sm btn-outline-primary ms-auto" @click="edit">
                    <i class="bi bi-pencil me-1"></i> Изменить
                </button>
            </header>
            <div class="sections">
                <section v-for="group in sections" :key="group.title" class="bg-white p-3">
                    <h3 class="fw-semibold mb-2"><i class="bi text-primary me-2" :class="'bi-'+group.icon"></i>{{ group.title }}</h3>
                    <dl class="mb-0">
                        <template v-for="key in group.keys" :key="key">
                            <div v-if="key!=='Name' && key!=='FullName'" class="detail">
                                <dt class="text-secondary fw-normal">{{ labels[key] }}</dt>
                                <dd class="mb-0">{{ company[key] || '—' }}</dd>
                            </div>
                        </template>
                    </dl>
                </section>
            </div>
        </article>
        <Modal v-if="draft" title="Изменить данные компании" @close="close">
            <form id="company-form" class="row g-3" @submit.prevent="save">
                <fieldset v-for="group in sections" :key="group.title" class="col-lg-6" :disabled="saving">
                    <legend class="fw-semibold"><i class="bi text-primary me-2" :class="'bi-'+group.icon"></i>{{ group.title }}</legend>
                    <div class="row g-2">
                        <label v-for="key in group.keys" :key="key" :class="['FullName','Name','LegalAddress','PostalAddress'].includes(key)?'col-12':'col-sm-6'">
                            {{ labels[key] }}{{ key==='Name'?' *':'' }}
                            <input class="form-control form-control-sm mt-1" v-model.trim="draft[key]"
                                :type="key==='Email'?'email':key==='Phone'?'tel':'text'"
                                :inputmode="sizes[key]?'numeric':undefined" :maxlength="sizes[key]||500"
                                :pattern="sizes[key]?'[0-9]{'+sizes[key]+'}':undefined"
                                :placeholder="sizes[key]?sizes[key]+' цифр':''" :required="key==='Name'">
                        </label>
                    </div>
                </fieldset>
            </form>
            <div v-if="error" class="alert alert-danger mt-3 mb-0" role="alert">{{ error }}</div>
            <template #footer>
                <button class="btn btn-sm btn-outline-secondary" :disabled="saving" @click="close">Отмена</button>
                <button class="btn btn-sm btn-primary" form="company-form" :disabled="saving || !draft.Name || !canEdit">{{ saving?'Сохранение…':'Сохранить' }}</button>
            </template>
        </Modal>
    </main>
</template>

<style scoped>
.company {font-size:13px}
.identity {flex:1 1 200px;min-width:0;overflow-wrap:anywhere}
.sections {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1px;background:var(--bs-border-color)}
h3,legend {font-size:14px}
.detail {display:grid;grid-template-columns:40% 1fr;gap:8px;padding:8px 0;overflow-wrap:anywhere}
.detail + .detail {border-top:1px solid var(--bs-gray-100)}
@media(max-width:991px){.sections{grid-template-columns:1fr}}
@media(max-width:520px){.detail{grid-template-columns:1fr;gap:2px}}
</style>
