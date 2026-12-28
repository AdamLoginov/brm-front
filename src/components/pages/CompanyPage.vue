<script setup>
import PhoneInput from '../PhoneInput.vue'
import {computed, onMounted, ref} from 'vue'
import api from '../../api'
import {employeeRights} from '../../utils/agreementAccess'
import Modal from './PaymentCalendar/Modal.vue'
import MultiSelect from '../MultiSelect.vue'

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
]
const bankFields = ['Bank','BIK','Account','Correspondent']
const accountDraft = ref(null)
const accountIndex = ref(-1)
const accounts = computed(() => company.value?.Accounts ?? [])
function editAccount(index = -1) {
    saved.value = false
    error.value = ''
    accountIndex.value = index
    accountDraft.value = {...accounts.value[index]}
}
function saveAccount() {
    const updated = [...accounts.value]
    if (accountIndex.value < 0) updated.push(accountDraft.value)
    else updated[accountIndex.value] = accountDraft.value
    return save({...company.value, Accounts:updated})
}
function removeAccount(index) {
    const a = accounts.value[index]
    if (!confirm('Удалить счёт ' + [a.Bank,a.Account].filter(Boolean).join(' · ') + ' из реквизитов компании?')) return
    return save({...company.value, Accounts:accounts.value.filter((_,i) => i !== index)})
}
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
const directors = ref([])
const loadingDirectors = ref(false)
const directorError = ref('')
function selectDirector(ids) {
    const employee = directors.value.find(item => item.ID === ids[0])
    draft.value.DirectorID = employee?.ID || 0
    draft.value.Director = employee?.Name || ''
    draft.value.Position = employee?.Position || ''
}
async function edit() {
    error.value = ''
    saved.value = false
    draft.value = {...company.value}
    directors.value = []
    directorError.value = ''
    if (!employeeRights.value.view_employees || loadingDirectors.value) return
    loadingDirectors.value = true
    try {
        const {data} = await api.get('/company', {params:{directors:1}})
        directors.value = data
    } catch {
        directorError.value = 'Не удалось загрузить сотрудников'
    } finally {
        loadingDirectors.value = false
    }
}
function close() {
    if (saving.value) return
    draft.value = null
    accountDraft.value = null
    error.value = ''
}
async function save(payload) {
    if (!canEdit.value || saving.value) return
    saved.value = false
    saving.value = true
    error.value = ''
    try {
        company.value = (await api.put('/company',payload)).data
        saved.value = true
        draft.value = null
        accountDraft.value = null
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
        <div v-else-if="error && !draft && !accountDraft" class="alert alert-danger" role="alert">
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
                <button v-if="canEdit" :disabled="saving" class="btn btn-sm btn-outline-primary ms-auto" @click="edit">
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
        <section v-if="company" class="border rounded-3 bg-white overflow-hidden mt-3">
            <header class="p-3 d-flex align-items-center gap-2 flex-wrap">
                <h3 class="fw-semibold m-0"><i class="bi bi-bank text-primary me-2"></i>Банковские счета</h3>
                <span class="badge rounded-pill bg-light text-secondary">{{ accounts.length }}</span>
                <button v-if="canEdit" :disabled="saving" class="btn btn-sm btn-outline-primary ms-auto" @click="editAccount()">
                    <i class="bi bi-plus-lg me-1"></i>Добавить счёт
                </button>
            </header>
            <p v-if="!accounts.length" class="px-3 pb-3 mb-0 text-secondary">Банковские счета пока не добавлены.</p>
            <div v-else class="table-responsive">
                <table class="table align-middle mb-0">
                    <thead class="table-light"><tr>
                        <th v-for="k in bankFields" :key="k">{{ labels[k] }}</th>
                        <th v-if="canEdit" class="text-end">Действия</th>
                    </tr></thead>
                    <tbody><tr v-for="(account,index) in accounts" :key="index">
                        <td v-for="k in bankFields" :key="k" :data-label="labels[k]" :class="k==='Bank'?'bank-name fw-semibold':'number'">{{ account[k] || '—' }}</td>
                        <td v-if="canEdit" class="text-end text-nowrap">
                            <button class="btn btn-sm btn-outline-primary me-1" :aria-label="'Изменить счёт '+(index+1)" title="Изменить счёт" :disabled="saving" @click="editAccount(index)"><i class="bi bi-pencil"></i></button>
                            <button class="btn btn-sm btn-outline-danger" :aria-label="'Удалить счёт '+(index+1)" title="Удалить счёт" :disabled="saving" @click="removeAccount(index)"><i class="bi bi-trash"></i></button>
                        </td>
                    </tr></tbody>
                </table>
            </div>
        </section>
        <Modal v-if="accountDraft" small :title="accountIndex < 0 ? 'Добавить счёт' : 'Изменить счёт'" @close="close">
            <form id="bank-form" class="row g-2" @submit.prevent="saveAccount">
                <label v-for="k in bankFields" :key="k" :class="k==='Bank'?'col-sm-8':k==='BIK'?'col-sm-4':'col-sm-6'">
                    {{ labels[k] }}{{ k==='Account'?' *':'' }}
                    <input v-model.trim="accountDraft[k]" class="form-control form-control-sm mt-1" type="text"
                        :disabled="saving" :required="k==='Account'" :maxlength="sizes[k] || 500"
                        :inputmode="sizes[k]?'numeric':undefined" :pattern="sizes[k]?'[0-9]{'+sizes[k]+'}':undefined"
                        :placeholder="sizes[k]?sizes[k]+' цифр':'Наименование банка'">
                </label>
            </form>
            <div v-if="error" class="alert alert-danger mt-3 mb-0" role="alert">{{ error }}</div>
            <template #footer>
                <button class="btn btn-sm btn-outline-secondary" :disabled="saving" @click="close">Отмена</button>
                <button class="btn btn-sm btn-primary" form="bank-form" :disabled="saving || !canEdit">{{ saving?'Сохранение…':'Сохранить' }}</button>
            </template>
        </Modal>
        <Modal v-if="draft" class="company-editor" title="Редактирование компании" aria-label="Редактирование компании" @close="close">
            <template #head>
                <i class="bi bi-buildings order-first rounded-3 bg-primary-subtle text-primary fs-6 lh-1 p-2" aria-hidden="true"></i>
            </template>
            <form id="company-form" class="company-groups" @submit.prevent="save(draft)">
                <fieldset v-for="group in sections" :key="group.title" class="border rounded-3 bg-white" :disabled="saving">
                    <legend class="fw-semibold d-flex align-items-center gap-2">
                        <i class="bi text-primary" :class="'bi-'+group.icon" aria-hidden="true"></i>{{ group.title }}
                    </legend>
                    <div class="company-fields">
                        <template v-for="key in group.keys" :key="key">
                        <div v-if="key==='Director'" class="director-field">
                            <span id="director-label">Руководитель</span>
                            <div v-if="employeeRights.view_employees" class="d-flex align-items-center gap-1 mt-1">
                                <MultiSelect class="director-select" searchable plain-selection :multiple="false"
                                    aria-labelledby="director-label" label-key="Name" :options="directors"
                                    :disabled="saving || loadingDirectors || !directors.length"
                                    :model-value="directors.some(d=>d.ID===draft.DirectorID)?[draft.DirectorID]:[]"
                                    :placeholder="loadingDirectors?'Загрузка…':draft.Director || (directors.length?'Выберите сотрудника':'Нет сотрудников')"
                                    search-placeholder="Поиск по ФИО" @update:model-value="selectDirector"/>
                                <button v-if="draft.DirectorID" class="btn btn-sm btn-light" type="button" aria-label="Снять выбор руководителя" @click="selectDirector([])"><i class="bi bi-x-lg"></i></button>
                            </div>
                            <input v-else class="form-control form-control-sm mt-1" :value="draft.Director" readonly>
                            <small v-if="directorError" class="text-danger">{{ directorError }}</small>
                        </div>
                        <label v-else-if="key==='Position'">Должность
                            <input class="form-control form-control-sm mt-1 bg-light" readonly :value="draft.Position" :placeholder="draft.Director?'Не указана в карточке сотрудника':'—'">
                        </label>
                        <label v-else :class="{'registration-field': ['INN','KPP','OGRN','OKPO'].includes(key)}">
                            {{ labels[key] }}<span v-if="key==='Name'" class="text-danger"> *</span>
                            <PhoneInput v-if="key==='Phone'" class="form-control form-control-sm mt-1" v-model="draft[key]" :name="key" />
                            <input v-else class="form-control form-control-sm mt-1" v-model.trim="draft[key]" :name="key"
                                :type="key==='Email'?'email':'text'"
                                :inputmode="sizes[key]?'numeric':undefined" :maxlength="sizes[key]||500"
                                :pattern="sizes[key]?'[0-9]{'+sizes[key]+'}':undefined"
                                :placeholder="sizes[key]?sizes[key]+' цифр':''" :required="key==='Name'">
                        </label>
                        </template>
                    </div>
                </fieldset>
            </form>
            <template #footer>
                <span v-if="error" class="me-auto text-danger" role="alert">{{ error }}</span>
                <span v-else class="me-auto text-secondary small d-none d-sm-inline"><span class="text-danger">*</span> Обязательное поле</span>
                <button class="btn btn-sm btn-outline-secondary" :disabled="saving" @click="close">Отмена</button>
                <button class="btn btn-sm btn-primary" form="company-form" :disabled="saving || !draft.Name || !canEdit">
                    <span v-if="saving" class="spinner-border spinner-border-sm me-1"></span>
                    <i v-else class="bi bi-check2 me-1"></i>{{ saving?'Сохранение…':'Сохранить' }}
                </button>
            </template>
        </Modal>
    </main>
</template>

<style scoped>
.company {font-size:13px}
.identity {flex:1 1 200px;min-width:0;overflow-wrap:anywhere}
.sections {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px;background:var(--bs-border-color)}
th,td {padding:10px 16px}
tbody tr:last-child td {border-bottom:0}
.bank-name {overflow-wrap:anywhere;min-width:140px}
.number {font-variant-numeric:tabular-nums;white-space:nowrap}
@media(max-width:900px){
    table,tbody,tr,td {display:block}
    thead {display:none}
    tr {padding:8px 16px;border-top:1px solid var(--bs-border-color)}
    td {padding:4px 0;border:0}
    td[data-label]::before {content:attr(data-label);display:block;font-size:12px;color:var(--bs-secondary-color);font-weight:400}
}
h3,legend {font-size:14px}
.company-editor[open] {
    display:flex;
    flex-direction:column;
    width:min(780px,96vw);
    overflow:hidden;
}
.company-editor :deep(> header), .company-editor :deep(> footer) {flex-shrink:0}
.company-editor :deep(> div) {overflow-y:auto;overscroll-behavior:contain;background:#f5f7fa}
.company-editor :deep(> footer) {align-items:center;flex-wrap:wrap;background:white!important;padding:12px 16px!important}
.company-editor [role="alert"] {flex:1 1 270px;overflow-wrap:anywhere}
.company-groups {display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
.company-groups fieldset {padding:14px 16px 16px}
.company-groups legend {margin-bottom:12px}
.company-fields {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px 14px}
.company-fields label,.director-field {grid-column:span 2;font-weight:500;color:var(--bs-secondary-color)}
.director-select {min-width:0;flex:1}
.director-select :deep(.multi-select-control) {min-height:33px;font-size:13px;font-weight:400}
.company-fields .registration-field {grid-column:span 1}
.company-fields input {font-size:13px;font-variant-numeric:tabular-nums;min-height:33px}
@media(max-width:700px){
    .company-fields {grid-template-columns:repeat(2,minmax(0,1fr))}
    .company-groups fieldset {padding:12px}
    .company-editor :deep(> div) {padding:10px!important}
}
.detail {display:grid;grid-template-columns:40% 1fr;gap:8px;padding:8px 0;overflow-wrap:anywhere}
.detail + .detail {border-top:1px solid var(--bs-gray-100)}
@media(max-width:991px){.sections{grid-template-columns:1fr}}
@media(max-width:520px){.detail{grid-template-columns:1fr;gap:2px}}
</style>
