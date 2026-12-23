<template>
  <!-- --------- новый код chat: карточка сотрудника в стиле форм создания и редактирования -->
  <div class="container-fluid employee-detail-page py-3">
    <router-link :to="{name: 'employee-cards'}" class="employee-back-link"><i class="bi bi-arrow-left" aria-hidden="true"></i> Сотрудники</router-link>
    <div v-if="errorMessage" class="alert alert-danger mt-3" role="alert">{{ errorMessage }}</div>
    <div v-if="loading" class="employee-panel p-4 mt-3 text-secondary" role="status"><span class="spinner-border spinner-border-sm me-2"></span>Загрузка карточки…</div>
    <template v-else-if="employeeCard">
      <!-- --------- новый код chat: крупный портрет слева и плотная сетка данных справа -->
      <div class="employee-overview mt-3">
        <aside class="employee-profile-column">
<header class="employee-panel employee-profile-header">
        <a v-if="avatarDocument && avatarUrl" :href="documentFileUrl(avatarDocument.ID)" @click.prevent="openDocument(avatarDocument)" target="_blank" rel="noopener" class="employee-avatar" aria-label="Открыть фото сотрудника">
          <img :src="avatarUrl" alt="Фото сотрудника" @error="avatarUrl = null">
        </a>
        <div v-else class="employee-avatar employee-avatar-empty"><i class="bi bi-person" aria-hidden="true"></i><span>Нет фото</span></div>
        <div class="employee-profile-title">
          <div class="employee-eyebrow">Карточка сотрудника</div>
          <h1>{{ fullName }}</h1>
          <p>{{ employeeCard.profession || 'Должность не указана' }}</p>
          <!-- новый код chat: на телефоне статусы занимают отдельную строку под фото -->
          <div class="d-flex flex-wrap gap-2 employee-profile-badges">
            <span class="employee-badge" :class="employeeCard.status ? 'text-danger border-danger' : 'text-success border-success'">{{ employeeCard.status ? 'Уволен' : 'Работает' }}</span>
            <span v-if="employeeCard.is_itr" class="employee-badge text-primary border-primary">ИТР</span>
            <span class="employee-badge text-secondary">{{ employeeCard.officially_employed ? 'Устроен официально' : 'Не устроен официально' }}</span>
          </div>
        </div>
        <router-link v-if="employeeRights.edit_employees" :to="{name: 'employee-card-update', params: {id: route.params.id}}" class="btn btn-primary btn-sm employee-edit-button"><i class="bi bi-pencil me-1" aria-hidden="true"></i>Редактировать</router-link>
      </header>
      <!-- новый код chat: быстрый доступ к контактам сразу под шапкой на телефоне -->
      <section class="employee-panel employee-mobile-contacts" aria-label="Контакты сотрудника">
        <h2>Контакты</h2>
        <a v-for="(phone, index) in phones" :key="index" href="#" role="button" :title="'Скопировать номер ' + phone" @click.prevent="copyContactValue(phone)" @keydown.space.prevent="copyContactValue(phone)"><i class="bi bi-copy" aria-hidden="true"></i><span>{{ phone }}</span></a> <!-- новый код chat: копирование на телефоне -->
        <p v-if="!phones.length">Телефон не указан</p>
        <a v-if="employeeCard.email" href="#" role="button" title="Скопировать email" @click.prevent="copyContactValue(employeeCard.email)" @keydown.space.prevent="copyContactValue(employeeCard.email)"><i class="bi bi-copy" aria-hidden="true"></i><span>{{ employeeCard.email }}</span></a> <!-- новый код chat -->
        <p v-else>Электронная почта не указана</p>
      </section>
        </aside>
        <div class="employee-main-column">
          <div class="employee-information-grid">
            <!-- новый код chat: работа слева, личные данные справа -->
<section class="employee-panel">
            <div class="employee-panel-heading"><span class="employee-section-icon"><i class="bi bi-briefcase" aria-hidden="true"></i></span><h2>Работа и оплата</h2></div>
            <dl class="employee-work-group">
              <div><dt>Должность</dt><dd>{{ employeeCard.profession || '—' }}</dd></div>
              <div><dt>Специализации</dt><dd class="d-flex flex-wrap gap-2">
                <span v-for="item in employeeCard.specializations || []" :key="item.ID" class="employee-specialization">{{ item.name }}</span>
                <span v-if="!employeeCard.specializations?.length">—</span>
              </dd></div>
              <!-- новый код chat: информационная плашка статуса -->
              <div class="employee-status-card">
                <dt><i class="bi bi-person-badge" aria-hidden="true"></i><span>Сотрудник ИТР</span></dt>
                <dd class="employee-status-value" :class="employeeCard.is_itr ? 'text-success border-success' : 'text-secondary'">
                  <i :class="employeeCard.is_itr ? 'bi bi-check2' : 'bi bi-dash'" aria-hidden="true"></i>{{ employeeCard.is_itr ? 'Да' : 'Нет' }}
                </dd>
              </div>
            </dl>
            <dl class="employee-work-group">
              <div><dt>Договор</dt><dd><router-link v-if="employeeCard.agreement_id" :to="{name: 'agreement', params: {id: employeeCard.agreement_id}}">{{ employeeCard.agreement?.short_name || employeeCard.agreement?.name || 'Договор № ' + employeeCard.agreement_id }}<i class="bi bi-arrow-up-right ms-1" aria-hidden="true"></i></router-link><span v-else class="text-secondary">Не закреплён за договором</span></dd></div> <!-- новый код chat: краткое название договора с резервным полным названием -->
              <div><dt>Начало работы</dt><dd>{{ displayDate(employeeCard.start_date) }}</dd></div>
              <!-- новый код chat: дата увольнения рядом с началом работы -->
              <div v-if="employeeCard.status"><dt>Уволен</dt><dd>{{ employeeCard.dismissal_date ? displayDate(employeeCard.dismissal_date) : 'Дата увольнения не указана' }}</dd></div>
            </dl>
            <dl class="employee-work-group">
              <div v-if="employeeRights.view_employee_salary"><dt>Ставка за смену</dt>
                <dd class="d-flex align-items-baseline flex-wrap gap-2">
                  <strong class="employee-money">{{ salaryRate }}</strong>
                  <small v-if="rates.length" class="text-secondary fw-normal" :title="rates[0].agreement">{{ ratePeriod(rates[0]) }}</small>
                  <button type="button" class="btn btn-link p-0 ms-auto" style="font-size: .875em" @click="historyOpen=true">Посмотреть историю</button>
                </dd>
              </div>
              <!-- --------- новый код chat: официальный статус и зарплата в общей строке -->
              <div class="employee-status-card employee-employment-summary">
                <dt><i class="bi bi-shield-check" aria-hidden="true"></i><span>Устроен официально</span></dt>
                <dd class="employee-status-value" :class="employeeCard.officially_employed ? 'text-success border-success' : 'text-secondary'">
                  <i :class="employeeCard.officially_employed ? 'bi bi-check2' : 'bi bi-dash'" aria-hidden="true"></i>{{ employeeCard.officially_employed ? 'Да' : 'Нет' }}
                </dd>
                <template v-if="employeeCard.officially_employed && employeeRights.view_employee_salary">
                  <dt class="employee-monthly-label">ЗП в месяц</dt>
                  <dd class="employee-monthly-value">{{ money((employeeCard.monthly_salary_kopecks || 0) / 100) }}</dd>
                </template>
              </div>
              <!-- новый код chat: приказ логически продолжает блок официального трудоустройства -->
              <div v-if="employeeCard.officially_employed" class="employee-order-summary">
                <dt><i class="bi bi-file-earmark-text me-1" aria-hidden="true"></i>Приказ о приёме</dt>
                <dd><template v-if="employeeCard.employment_order_number || employeeCard.employment_order_date"><span v-if="employeeCard.employment_order_number">№ {{ employeeCard.employment_order_number }}</span><span v-if="employeeCard.employment_order_date">{{ employeeCard.employment_order_number ? ' от ' : 'От ' }}{{ displayDate(employeeCard.employment_order_date) }}</span></template><span v-else class="text-secondary">Не указан</span></dd>
              </div>
              <!-- --------- конец нового кода chat -->
            </dl>
          </section>
            <div class="employee-personal-column">
<section class="employee-panel">
            <div class="employee-panel-heading"><span class="employee-section-icon"><i class="bi bi-person" aria-hidden="true"></i></span><h2>Личные данные</h2></div>
            <dl class="employee-data-grid">
              <div><dt>Дата рождения</dt><dd>{{ displayDate(employeeCard.date_of_birth) }}</dd></div>
              <div><dt>Город проживания</dt><dd>{{ employeeCard.place_of_residence || '—' }}</dd></div>
              <div><dt>Семейное положение</dt><dd>{{ employeeCard.marital_status || '—' }}</dd></div>
              <div><dt>Образование</dt><dd>{{ employeeCard.education || '—' }}</dd></div>
              <div><dt>Опыт работы</dt><dd>{{ employeeCard.experience || '—' }}</dd></div>
              <!-- новый код chat: алименты в одном ряду с образованием и опытом -->
              <div><dt>Алименты</dt><dd>{{ employeeCard.has_alimony ? 'Да' : 'Нет' }}</dd></div>
            </dl>
          </section>
<!-- новый код chat: контакты в группе личных данных -->
<section class="employee-panel employee-desktop-contacts">
            <div class="employee-panel-heading"><span class="employee-section-icon"><i class="bi bi-telephone" aria-hidden="true"></i></span><h2>Контакты</h2></div>
            <dl class="employee-data-grid employee-data-grid-two">
              <div><dt>Телефоны</dt><dd>
                <div v-for="(phone, index) in phones" :key="index" class="employee-phone"><a href="#" role="button" :title="'Скопировать номер ' + phone" @click.prevent="copyContactValue(phone)" @keydown.space.prevent="copyContactValue(phone)">{{ phone }}<i class="bi bi-copy ms-2" aria-hidden="true"></i></a></div> <!-- новый код chat -->
                <span v-if="!phones.length">—</span>
              </dd></div>
              <div><dt>Электронная почта</dt><dd><a v-if="employeeCard.email" href="#" role="button" title="Скопировать email" @click.prevent="copyContactValue(employeeCard.email)" @keydown.space.prevent="copyContactValue(employeeCard.email)">{{ employeeCard.email }}<i class="bi bi-copy ms-2" aria-hidden="true"></i></a><span v-else>—</span></dd></div> <!-- новый код chat -->
            </dl>
          </section>
<section class="employee-panel">
            <div class="employee-panel-heading"><span class="employee-section-icon"><i class="bi bi-person-vcard" aria-hidden="true"></i></span><h2>Паспорт и СНИЛС</h2></div>
            <dl class="employee-data-grid">
              <div><dt>Серия паспорта</dt><dd>{{ employeeCard.pasport_serial || '—' }}</dd></div>
              <div><dt>Номер паспорта</dt><dd>{{ employeeCard.pasport_number || '—' }}</dd></div>
              <div><dt>СНИЛС</dt><dd>{{ employeeCard.snils || '—' }}</dd></div>
            </dl>
          </section>
<section class="employee-panel">
            <div class="employee-panel-heading"><span class="employee-section-icon"><i class="bi bi-person-bounding-box" aria-hidden="true"></i></span><h2>Рабочая одежда</h2></div>
            <dl class="employee-data-grid">
              <div><dt>Размер одежды</dt><dd>{{ employeeCard.clothing_size || '—' }}</dd></div>
              <div><dt>Размер обуви</dt><dd>{{ employeeCard.shoe_size || '—' }}</dd></div>
              <div><dt>Рост</dt><dd>{{ employeeCard.height_cm ? employeeCard.height_cm + ' см' : '—' }}</dd></div>
            </dl>
          </section>
            </div>
          </div>
<EmployeeStatisticsComponent :employee-id="route.params.id" /> <!-- новый код chat: годовая статистика перед документами -->
<section class="employee-panel employee-documents">
            <div class="employee-panel-heading employee-documents-heading">
              <div class="d-flex align-items-center gap-2"><span class="employee-section-icon"><i class="bi bi-files" aria-hidden="true"></i></span><h2>Документы</h2><span class="employee-document-count">{{ documents.length }}</span></div>
              <div class="document-actions d-flex flex-wrap gap-2">
                <button v-if="documents.length" type="button" class="btn btn-outline-primary btn-sm" :disabled="archiving" @click="downloadArchive">
                  <span v-if="archiving" class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
                  <i v-else class="bi bi-file-earmark-zip me-1" aria-hidden="true"></i>
                  {{ archiving ? 'Готовим архив…' : 'Скачать архивом' }}
                </button>
                <router-link v-if="employeeRights.edit_employees" :to="{name: 'employee-card-document-create', params: {id: route.params.id}}" class="btn btn-outline-primary btn-sm"><i class="bi bi-plus-lg me-1" aria-hidden="true"></i>Добавить документ</router-link>
              </div>
            </div>
            <div v-if="documents.length" class="table-responsive">
              <table class="table employee-document-table mb-0">
                <thead><tr><th class="text-center">№</th><th>Документ</th><th>Файл</th><th>Добавлен</th><th><span class="visually-hidden">Действия</span></th></tr></thead>
                <!-- новый код chat: разделы документов по приоритету надкатегории -->
                <tbody v-for="group in documentGroups" :key="group.id">
                  <!-- новый код chat: заголовок надкатегории с иконкой и количеством документов -->
                  <tr class="document-group-heading"><th colspan="5" scope="rowgroup"><div class="document-group-title"><span class="document-group-icon"><i class="bi bi-folder2" aria-hidden="true"></i></span><h3>{{ group.name }}</h3><span class="document-group-count">{{ group.items.length }}</span></div></th></tr>
                  <tr v-for="(document, index) in group.items" :key="document.ID" :class="{'expired-document': document.category_document_card?.has_expiry && (!document.expires_on || document.expires_on < today)}">
                  <td class="text-center text-secondary">
                    <span class="position-relative">{{ index + 1 }}<span v-if="document.caution" class="caution-dot" role="img" aria-label="Осторожно" title="Осторожно"></span></span>
                  </td>
                  <!-- новый код chat: подписи документов в мобильном списке -->
                  <td data-label="Категория" :title="document.category_document_card?.category_name || 'Без категории'"><span v-if="document.caution" class="caution-dot d-md-none me-1" role="img" aria-label="Осторожно" title="Осторожно"></span>{{ document.category_document_card?.category_name || 'Без категории' }}<small v-if="document.category_document_card?.has_expiry && document.expires_on" class="d-block text-secondary">До {{ document.expires_on.split('-').reverse().join('.') }}</small><small v-else-if="document.category_document_card?.has_expiry" class="d-block text-danger">Не указан срок действия</small></td>
                  <td data-label="Файл"><a :href="documentFileUrl(document.ID)" :title="document.file_name" :aria-label="'Открыть файл: ' + document.file_name" target="_blank" rel="noopener" class="employee-file-link" @click.prevent="openDocument(document)"><i class="bi bi-file-earmark-text" aria-hidden="true"></i><span>{{ document.file_name }}</span></a></td>
                  <!-- новый код chat: короткая дата только для мобильной строки документа -->
                  <td class="text-nowrap text-secondary" data-label="Добавлен" :title="displayDate(document.CreatedAt)"><span class="document-date-desktop">{{ displayDate(document.CreatedAt) }}</span><span class="document-date-mobile">{{ displayDate(document.CreatedAt).replace(/\.(\d{2})(\d{2})$/, '.$2') }}</span></td>
                  <td class="text-end text-nowrap">
                    <button type="button" class="btn btn-outline-primary btn-sm download-document" :class="{'me-1':employeeRights.edit_employees}"
                        :disabled="downloading.has(document.ID) || deletingID === document.ID" title="Скачать документ"
                        :aria-label="'Скачать документ: '+document.file_name" @click="downloadDocument(document, $event)">
                      <span v-if="downloading.has(document.ID)" class="spinner-border spinner-border-sm" aria-hidden="true"></span>
                      <i v-else class="bi bi-download" aria-hidden="true"></i>
                    </button>
                    <!-- новый код chat: изменение категории загруженного файла -->
                    <button v-if="employeeRights.edit_employees" class="btn btn-outline-primary btn-sm me-1" type="button" :disabled="deletingID !== null" :aria-label="'Изменить категорию: '+document.file_name" title="Изменить категорию" @click="editCategory(document)"><i class="bi bi-pencil" aria-hidden="true"></i></button>
                    <button v-if="employeeRights.edit_employees" type="button" class="btn btn-outline-danger btn-sm" :disabled="deletingID !== null" :aria-label="'Удалить документ ' + document.file_name" title="Удалить документ" @click="deleteEmployeeCardDocumentHandler(document.ID)"><span v-if="deletingID === document.ID" class="spinner-border spinner-border-sm" aria-hidden="true"></span><i v-else class="bi bi-trash" aria-hidden="true"></i></button></td>
                </tr></tbody>
              </table>
            </div>
            <div v-else class="employee-empty-state"><i class="bi bi-folder2-open" aria-hidden="true"></i><span>Документы пока не добавлены</span></div>
          </section>
        </div>
      </div>
      <!-- --------- конец нового кода chat -->
    </template>
  </div>
  <!-- --------- конец нового кода chat -->
  <div v-if="copyMessage" class="copy-feedback" :class="{ 'text-danger': copyFailed }" role="status" aria-live="polite">{{ copyMessage }}</div> <!-- новый код chat: уведомление снизу -->
  <WorkOrderDialog v-if="editedDocument" compact title="Изменить категорию документа" :subtitle="editedDocument.file_name" :busy="savingCategory" @close="editedDocument=null">
    <div id="document-category-label" class="form-label">Категория документа</div>
                <MultiSelect portal plain-selection :multiple="false" :options="categories" label-key="category_name"
                    :group-label="category => category.group?.name || 'Без группы'" :disabled="savingCategory || !categories.length"
                    :model-value="selectedCategory ? [selectedCategory] : []"
                    @update:model-value="selectedCategory = $event[0]" aria-labelledby="document-category-label"
                    placeholder="Выберите категорию" search-placeholder="Поиск по названию категории" />
    <label v-if="categories.find(c=>c.ID===selectedCategory)?.has_expiry" class="form-label">Действителен до<input v-model="expiresOn" type="date" class="form-control form-control-sm"></label>
    <label class="form-check form-switch mt-3 mb-0">
      <input v-model="caution" type="checkbox" role="switch" class="form-check-input" :disabled="savingCategory">
      <span class="form-check-label">Осторожно</span>
    </label>
    <p v-if="categoryError" class="alert alert-danger mt-2 mb-0" role="alert">{{ categoryError }}</p>
    <template #footer><button class="btn btn-outline-secondary btn-sm" :disabled="savingCategory" @click="editedDocument=null">Отмена</button>
      <button class="btn btn-primary btn-sm" :disabled="savingCategory || !categories.length || !selectedCategory || (caution===!!editedDocument.caution && selectedCategory===editedDocument.category_employee_document_id && expiresOn===(editedDocument.expires_on || '')) || (categories.find(c=>c.ID===selectedCategory)?.has_expiry && !expiresOn)" @click="saveCategory">Сохранить</button></template>
  </WorkOrderDialog>
  <WorkOrderDialog v-if="historyOpen && employeeRights.view_employee_salary" title="История ставок за смену" @close="historyOpen=false">
    <p v-if="ratesLoading" role="status">Загрузка…</p>
    <div v-else-if="ratesError" class="alert alert-danger" role="alert">{{ ratesError }}</div>
    <p v-else-if="!rates.length" class="text-secondary">В доступных табелях ставок пока нет.</p>
    <table v-else class="table table-sm align-middle"><thead><tr><th>Табель</th><th>Договор</th><th class="text-end">Ставка за смену</th></tr></thead>
      <tbody><tr v-for="(row,index) in rates" :key="index"><td>{{ ratePeriod(row) }}</td><td>{{ row.agreement }}</td><td class="text-end text-nowrap">{{ formatRate(row.rate) }}</td></tr></tbody>
    </table>
  </WorkOrderDialog>
</template>

<script setup>
import MultiSelect from '../../MultiSelect.vue';
import { employeeRights } from '../../../utils/agreementAccess';

// --------- новый код chat: представление данных и состояния карточки
import { useRoute } from 'vue-router';
import api from '../../../api';
import WorkOrderDialog from '../Agreement/WorkOrderDialog.vue'; // новый код chat
import { documentFileUrl, ensureFileAccess, openDocumentFile } from '../../../utils/fileAccess';
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'; // новый код chat
// --------- новый код chat: копирование контактов с уведомлением, включая локальный HTTP
const copyMessage = ref(''), copyFailed = ref(false);
let copyTimer, copyDisposed = false;
const copyContactValue = async value => {
  clearTimeout(copyTimer);
  copyFailed.value = false;
  try {
    if (window.isSecureContext && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
    } else {
      const previousFocus = document.activeElement;
      const field = document.createElement('textarea');
      field.value = value;
      field.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
      document.body.appendChild(field);
      try {
        field.focus(); field.select();
        if (!document.execCommand('copy')) throw new Error('Copy failed');
      } finally { field.remove(); previousFocus?.focus(); }
    }
    if (copyDisposed) return;
    copyMessage.value = `Скопировано: ${value}`;
  } catch {
    if (copyDisposed) return;
    copyFailed.value = true;
    copyMessage.value = 'Не удалось скопировать. Проверьте разрешения браузера.';
  }
  copyTimer = setTimeout(() => { copyMessage.value = ''; }, 3000);
};
onBeforeUnmount(() => { copyDisposed = true; clearTimeout(copyTimer); });
// --------- конец нового кода chat
import { formatDateStr } from '../../../utils/date';
import EmployeeStatisticsComponent from './EmployeeStatisticsComponent.vue'; // новый код chat: статистика по табелям

const route = useRoute();
const employeeCard = ref(null);
const avatarUrl = ref(null);
const loading = ref(true);
const errorMessage = ref('');
const deletingID = ref(null);
// новый код chat: выбор категории и обновление групп и фотографии в открытой карточке.
const caution=ref(false);
const expiresOn=ref('');
const dateFormatter = new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Moscow', year:'numeric', month:'2-digit', day:'2-digit'});
const today = ref(dateFormatter.format(new Date()));
let dateTimer;
onMounted(()=>{dateTimer=setInterval(()=>{today.value=dateFormatter.format(new Date())},60000)});
onBeforeUnmount(()=>clearInterval(dateTimer));
const editedDocument=ref(null), categories=ref([]), selectedCategory=ref(0), savingCategory=ref(false), categoryError=ref('');
async function editCategory(doc){
  editedDocument.value=doc;
  caution.value=!!doc.caution;
  expiresOn.value=doc.expires_on || '';
  selectedCategory.value=doc.category_document_card?.ID || 0;
  categories.value=[];categoryError.value='';
  try{
    const {data}=await api.get('/employeescard/document/category');
    if(editedDocument.value!==doc)return;
    categories.value=data.sort((a,b)=>(a.group?.priority ?? Infinity)-(b.group?.priority ?? Infinity) || a.category_name.localeCompare(b.category_name,'ru'));
  }catch{if(editedDocument.value===doc)categoryError.value='Не удалось загрузить категории.';}
}
async function saveCategory(){
  const doc=editedDocument.value,category=categories.value.find(c=>c.ID===selectedCategory.value);
  if(!category || savingCategory.value)return;
  savingCategory.value=true;categoryError.value='';
  try{
    await api.put('/employeescard/document/reclassify/'+doc.ID,{category_employee_document_id:category.ID,caution:caution.value,expires_on:expiresOn.value});
    doc.caution=caution.value;
    doc.category_employee_document_id=category.ID;
    doc.category_document_card=category; doc.expires_on=category.has_expiry ? expiresOn.value : '';
    editedDocument.value=null;
    await getAvatarHandler();
  }catch(e){categoryError.value=typeof e.response?.data==='string'?e.response.data.trim():'Не удалось сохранить категорию.';}
  finally{savingCategory.value=false;}
}
const documents = computed(() => employeeCard.value?.employee_documents || []);
// --------- новый код chat: надкатегории по приоритету, без группы в конце
const documentGroups = computed(() => {
  const groups = new Map();
  for (const document of documents.value) {
    const group = document.category_document_card?.group;
    const id = group?.ID || 0;
    if (!groups.has(id)) groups.set(id,{id,name:group?.name || 'Без группы',priority:group?.priority ?? Infinity,items:[]});
    groups.get(id).items.push(document);
  }
  // новый код chat: внутри надкатегории документы упорядочены по категории и имени файла
  for (const group of groups.values()) {
    group.items.sort((a,b) =>
      (a.category_document_card?.category_name || 'Без категории').localeCompare(b.category_document_card?.category_name || 'Без категории','ru') ||
      (a.file_name || '').localeCompare(b.file_name || '', 'ru', {numeric:true}) ||
      a.ID - b.ID
    );
  }
  return [...groups.values()].sort((a,b) => a.priority - b.priority || a.name.localeCompare(b.name,'ru'));
});
// --------- конец нового кода chat
const avatarDocument = computed(() => documents.value.filter(item => item.category_document_card?.category_name === 'Фото').at(-1));
const fullName = computed(() => [employeeCard.value?.surname, employeeCard.value?.name, employeeCard.value?.middle_name].filter(Boolean).join(' ') || 'Без имени');
const phones = computed(() => employeeCard.value?.phones?.length ? employeeCard.value.phones : (employeeCard.value?.phone ? [employeeCard.value.phone] : []));
const displayDate = value => value && !String(value).startsWith('0001-') ? formatDateStr(value) || '—' : '—';
const money = value => Number(value).toLocaleString('ru-RU', {style: 'currency', currency: 'RUB'});
const rates = ref([]), historyOpen = ref(false), ratesLoading = ref(false), ratesError = ref('');
const ratePeriod = row => String(row.month).padStart(2,'0') + '.' + row.year;
function formatRate(raw) {
  if (!raw?.trim()) return '—';
  const number = Number(raw.replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(number) ? money(number) : raw;
}
const salaryRate = computed(() => formatRate(rates.value[0]?.rate ?? employeeCard.value?.salary_rate));
watch(() => [route.params.id,employeeRights.value.view_employee_salary], async ([id,allowed],_,onCleanup) => {
  let current = true;
  onCleanup(() => { current = false; });
  rates.value=[]; ratesError.value=''; historyOpen.value=false; ratesLoading.value=!!(id && allowed);
  if (!id || !allowed) return;
  try {
    const {data} = await api.get(`/employeescard/${id}/shift-rates`);
    if (current) rates.value=data;
  } catch {
    if (current) ratesError.value='Не удалось загрузить историю ставок.';
  } finally { if (current) ratesLoading.value=false; }
}, {immediate:true});

const getEmployeeCardDetailHandler = async () => {
  loading.value = true;
  errorMessage.value = '';
  try {
    const {data} = await api.get(`/employeescard/${route.params.id}/detail`);
    employeeCard.value = data;
    await getAvatarHandler();
  } catch (err) {
    errorMessage.value = 'Не удалось загрузить карточку сотрудника. Обновите страницу.';
  } finally {
    loading.value = false;
  }
};

const deleteEmployeeCardDocumentHandler = async id => {
  if (deletingID.value !== null || !window.confirm('Удалить документ сотрудника?')) return;
  deletingID.value = id;
  errorMessage.value = '';
  try {
    await api.delete(`/employeescard/document/${id}/delete`);
    employeeCard.value.employee_documents = documents.value.filter(item => item.ID !== id);
    await getAvatarHandler();
  } catch (err) {
    errorMessage.value = 'Не удалось удалить документ. Попробуйте ещё раз.';
  } finally {
    deletingID.value = null;
  }
};

const getAvatarHandler = async () => {
  avatarUrl.value = null;
  const document = avatarDocument.value;
  if (!document) return;
  try {
    await ensureFileAccess();
    if (avatarDocument.value?.ID === document.ID) avatarUrl.value = documentFileUrl(document.ID) + '?preview=avatar';
  } catch (err) {
    console.error(err);
  }
};
const openDocument = document => openDocumentFile(document.ID);
// Скачиваем через защищённую ссылку, не открывая вкладку просмотра.
const downloading = ref(new Set());
// Один защищённый запрос для всех надкатегорий карточки.
const archiving = ref(false);
async function downloadArchive() {
  if (archiving.value) return;
  const id = route.params.id;
  archiving.value = true;
  try {
    await ensureFileAccess();
    const response = await fetch('/api/files/documents/employee/' + encodeURIComponent(id) + '/archive');
    if (!response.ok || response.headers.get('Content-Type') !== 'application/zip') {
      throw new Error('Не удалось скачать все документы. Проверьте доступность файлов и повторите попытку.');
    }
    const header = response.headers.get('Content-Disposition') || '';
    const encoded = header.match(/filename\*=utf-8''([^;]+)/i);
    const link = document.createElement('a');
    link.download = encoded ? decodeURIComponent(encoded[1]) : header.match(/filename="?([^";]+)/i)?.[1] || 'Документы.zip';
    link.href = URL.createObjectURL(await response.blob());
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  } catch (error) {
    window.alert(error instanceof TypeError ? 'Ошибка сети при скачивании архива.' : error.message);
  } finally {
    archiving.value = false;
  }
}
async function downloadDocument(file, event) {
  if (downloading.value.has(file.ID)) return;
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    event.currentTarget.animate(
      { transform: ['none', 'translateY(2px) scale(.93)', 'translateY(-1px)', 'none'] },
      { duration: 320, easing: 'ease-out' }
    );
  }
  downloading.value.add(file.ID);
  try {
    await ensureFileAccess();
    const link = document.createElement('a');
    link.href = documentFileUrl(file.ID);
    link.download = file.file_name;
    link.click();
  } catch (error) {
    window.alert(error.message || 'Не удалось скачать документ.');
  } finally {
    downloading.value.delete(file.ID);
  }
}
onMounted(getEmployeeCardDetailHandler);
// --------- конец нового кода chat
</script>

<style scoped>
.caution-dot {display:inline-block;width:6px;height:6px;border-radius:50%;background:#dc2626;vertical-align:middle;}
td:first-child .caution-dot {position:absolute;top:-2px;right:-6px;}
.employee-document-table tr.expired-document > td {background-color:#fbe9eb;}
/* новый код chat: уведомление как в списке сотрудников */
.copy-feedback { position: fixed; right: 20px; bottom: 20px; z-index: 1090; padding: 12px 16px; max-width: calc(100vw - 40px); border: 1px solid #dfe5ed; border-radius: 10px; background: #fff; color: #218259; box-shadow: 0 4px 20px #26344518; font-size: 13px; overflow-wrap: anywhere; }
/* --------- новый код chat: единое оформление карточки с формами сотрудника */
.employee-detail-page { max-width: none; font-size: 14px; }
.employee-back-link { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: var(--bs-secondary-color); text-decoration: none; }
.employee-back-link:hover { color: var(--bs-primary); }
.employee-panel { border: 1px solid var(--bs-border-color); border-radius: 10px; padding: 18px; background: var(--bs-body-bg); }
.employee-profile-header { display: flex; flex-direction: column; align-items: stretch; gap: 18px; }
.employee-avatar { display: block; width: 258px; max-width: 100%; aspect-ratio: 258 / 318; height: auto; align-self: center; flex-shrink: 0; border-radius: 8px; overflow: hidden; }
.employee-avatar img { width: 100%; height: 100%; object-fit: cover; object-position: center top; }
.employee-avatar-empty { display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 5px; background: var(--bs-tertiary-bg); color: var(--bs-secondary-color); font-size: 12px; }
.employee-avatar-empty > i { font-size: 33px; }
.employee-profile-title { flex: 1; min-width: 0; }
.employee-eyebrow { color: var(--bs-secondary-color); font-size: 13px; margin-bottom: 4px; }
.employee-profile-title h1 { margin: 0 0 5px; font-size: 24px; font-weight: 600; overflow-wrap: anywhere; }
.employee-profile-title p { margin: 0 0 10px; color: var(--bs-secondary-color); font-size: 15px; }
/* новый код chat: компактные теги статуса, ИТР и официального трудоустройства */
.employee-badge { display: inline-block; border: 1px solid var(--bs-border-color); border-radius: 5px; padding: 2px 6px; font-size: 12px; line-height: 1.4; font-weight: 400; }
.employee-edit-button { flex-shrink: 0; width: 100%; padding: 8px 12px; }
/* --------- новый код chat: адаптивные колонки без ограничения ширины страницы */
.employee-overview { display: grid; grid-template-columns: 296px minmax(0, 1fr); align-items: start; gap: 16px; }
.employee-profile-column, .employee-main-column, .employee-personal-column { display: grid; gap: 16px; min-width: 0; }
.employee-information-grid { display: grid; grid-template-columns: minmax(300px, 1fr) minmax(0, 1.4fr); align-items: stretch; gap: 16px; }
.employee-main-column > .employee-documents { min-width: 0; }
@media (max-width: 1199px) {
  .employee-information-grid { grid-template-columns: 1fr; }
}
@media (max-width: 767px) {
  .employee-overview { grid-template-columns: 1fr; }
}
/* --------- конец нового кода chat */
.employee-panel-heading { display: flex; align-items: center; gap: 9px; margin-bottom: 18px; }
.employee-panel-heading h2 { margin: 0; font-size: 16px; font-weight: 600; }
.employee-section-icon { display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 30px; flex-shrink: 0; border-radius: 8px; color: var(--bs-primary); background: var(--bs-primary-bg-subtle); font-size: 16px; }
.employee-data-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px 16px; margin: 0; }
.employee-data-grid-two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
dt { font-size: 14px; font-weight: 500; color: var(--bs-secondary-color); margin-bottom: 5px; }
dd { margin: 0; font-size: 15px; overflow-wrap: anywhere; }
dd a, .employee-file-link { text-decoration: none; }
dd a:hover, .employee-file-link:hover { text-decoration: underline; }
.employee-phone + .employee-phone { margin-top: 6px; }
.employee-work-group { display: grid; gap: 16px; margin: 0; }
.employee-work-group + .employee-work-group { margin-top: 18px; padding-top: 18px; border-top: 1px solid var(--bs-border-color); }
/* --------- новый код chat: статусы в стиле блоков формы сотрудника */
.employee-status-card { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px; border-radius: 8px; background: var(--bs-tertiary-bg); }
.employee-status-card dt { display: flex; align-items: center; gap: 9px; margin: 0; color: var(--bs-body-color); }
.employee-status-card dt > i { color: var(--bs-primary); flex-shrink: 0; }
.employee-status-value { display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0; padding: 3px 7px; border: 1px solid var(--bs-border-color); border-radius: 6px; background: var(--bs-body-bg); font-size: 13px; }
/* --------- конец нового кода chat */
/* --------- новый код chat: компактная строка официальной оплаты с переносом на узких экранах */
.employee-employment-summary { flex-wrap: wrap; justify-content: flex-start; gap: 8px 10px; }
.employee-employment-summary .employee-monthly-label { margin-left: auto; padding-left: 10px; border-left: 1px solid var(--bs-border-color); }
.employee-monthly-value { font-size: 15px; font-weight: 500; white-space: nowrap; font-variant-numeric: tabular-nums; }
.employee-order-summary { padding: 10px 12px; border: 1px solid var(--bs-border-color); border-radius: 8px; background: #f8f9fa; } /* новый код chat: приказ в стилистике блока работы */
.employee-order-summary dd { margin-bottom: 0; overflow-wrap: anywhere; } /* новый код chat */
/* --------- конец нового кода chat */
.employee-specialization { font-size: 13px; padding: 4px 8px; border-radius: 6px; border: 1px solid var(--bs-border-color); }
.employee-money { font-size: 17px; font-weight: 500; font-variant-numeric: tabular-nums; }
.employee-documents { padding: 0; overflow: hidden; }
/* новый код chat: заголовки групп документов, в том числе на телефоне */
.employee-document-table .document-group-heading {display:table-row;background:var(--bs-tertiary-bg);}
.employee-document-table .document-group-heading th {padding:5px 16px;background:var(--bs-tertiary-bg);white-space:normal;border-bottom:1px solid var(--bs-border-color);} /* новый код chat: компактная высота заголовка */
/* новый код chat: заголовки надкатегорий в едином стиле карточки сотрудника */
.document-group-title {display:flex;align-items:center;gap:9px;color:var(--bs-body-color);}
.document-group-title h3 {margin:0;font-size:14px;font-weight:600;overflow-wrap:anywhere;}
.document-group-icon {display:inline-grid;place-items:center;width:22px;height:22px;flex-shrink:0;border-radius:5px;background:var(--bs-primary-bg-subtle);color:var(--bs-primary);font-size:13px;} /* новый код chat: уменьшенная иконка */
.document-group-count {margin-left:auto;flex-shrink:0;padding:2px 8px;border-radius:20px;background:var(--bs-body-bg);border:1px solid var(--bs-border-color);font-size:12px;font-weight:400;color:var(--bs-secondary-color);}
.employee-document-table tbody + tbody .document-group-heading th {border-top:1px solid var(--bs-border-color);}
.employee-documents-heading { justify-content: space-between; flex-wrap: wrap; gap: 12px; padding: 16px 18px; margin: 0; }
.employee-document-count { border-radius: 5px; padding: 2px 6px; font-size: 13px; background: var(--bs-tertiary-bg); color: var(--bs-secondary-color); }
.employee-document-table { font-size: 15px; }
.download-document { width: 34px; }
.employee-document-table th { font-size: 14px; font-weight: 500; background: var(--bs-tertiary-bg); color: var(--bs-secondary-color); white-space: nowrap; }
.employee-document-table td, .employee-document-table th { padding: 10px 16px; vertical-align: middle; }
.employee-document-table tr:last-child td { border-bottom: 0; }
.employee-document-table th:first-child { width: 44px; }
.employee-file-link { display: inline-flex; align-items: flex-start; gap: 8px; min-width: 160px; }
.employee-file-link span { overflow-wrap: anywhere; }
.employee-empty-state { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 28px 16px; color: var(--bs-secondary-color); border-top: 1px solid var(--bs-border-color); }
.employee-detail-page .btn { font-size: 15px; border-radius: 6px; }
/* --------- новый код chat: компактная правая группа, общий нижний край с блоком работы */
.employee-personal-column { gap: 10px; align-content: stretch; } /* новый код chat: блоки заполняют общую высоту соседней колонки */
.employee-personal-column > .employee-panel { padding: 12px 16px; }
.employee-personal-column .employee-panel-heading { margin-bottom: 10px; }
.employee-personal-column .employee-data-grid { gap: 10px 14px; }
.employee-personal-column dt { margin-bottom: 3px; }
.employee-personal-column .employee-phone + .employee-phone { margin-top: 4px; }
/* --------- конец нового кода chat */
@media (max-width: 767px) {
  .employee-profile-header { flex-wrap: wrap; gap: 12px; }
  .employee-profile-title h1 { font-size: 21px; }
  .employee-data-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }

}
@media (max-width: 575px) {
  .employee-panel { padding: 14px; }
  .employee-documents { padding: 0; }
  .employee-avatar { width: 258px; height: auto; }
  .employee-data-grid { grid-template-columns: 1fr; gap: 14px; }
  .employee-documents-heading { padding: 14px; }
}
/* --------- конец нового кода chat */
/* новый код chat: мобильная компоновка не затрагивает экран от 768 px */
.employee-mobile-contacts { display: none; }
/* новый код chat: полная дата сохраняется на компьютере */
.document-date-mobile { display: none; }
@media (max-width: 767px) {
  .employee-detail-page { font-size: 16px; color: #000; }
  .employee-back-link { min-height: 44px; font-size: 16px; color: #000; }
  .employee-overview, .employee-profile-column, .employee-main-column { gap: 12px; }
  .employee-panel, .employee-personal-column > .employee-panel { padding: 14px; }
  /* новый код chat: увеличенный портрет и отдельные строки статусов и редактирования */
  .employee-profile-header { display: grid; grid-template-columns: clamp(108px, 32vw, 144px) minmax(0, 1fr); align-items: start; gap: 8px 14px; }
  .employee-avatar { grid-column: 1; grid-row: 1 / 4; width: 100%; height: auto; aspect-ratio: 258 / 318; align-self: start; }
  .employee-profile-title { display: contents; }
  .employee-profile-title .employee-eyebrow { grid-column: 2; grid-row: 1; margin: 0; }
  .employee-profile-title h1 { grid-column: 2; grid-row: 2; margin: 0; }
  .employee-profile-title p { grid-column: 2; grid-row: 3; margin: 0; }
  .employee-profile-badges { grid-column: 1 / -1; grid-row: 4; padding-top: 6px; margin-top: 4px; border-top: 1px solid var(--bs-border-color); }
  .employee-avatar-empty { font-size: 12px; color: #000; }
  .employee-profile-title h1 { font-size: 20px; line-height: 1.35; color: #000; }
  .employee-profile-title p { font-size: 16px; color: #000; overflow-wrap: anywhere; }
  .employee-eyebrow { font-size: 14px; color: #000; }
  .employee-badge { font-size: 14px; white-space: normal; color: #000 !important; }
  .employee-edit-button { grid-column: 1 / -1; grid-row: 5; margin-top: 4px; }
  .employee-detail-page .btn { min-height: 44px; min-width: 44px; font-size: 16px; display: inline-flex; align-items: center; justify-content: center; }
  .employee-mobile-contacts { display: grid; gap: 8px; }
  .employee-mobile-contacts h2 { font-size: 18px; margin: 0 0 4px; }
  .employee-mobile-contacts a { display: flex; align-items: center; gap: 10px; min-height: 44px; color: #000; text-decoration: none; min-width: 0; }
  .employee-mobile-contacts a span { min-width: 0; overflow-wrap: anywhere; }
  .employee-mobile-contacts a i { flex-shrink: 0; }
  .employee-mobile-contacts p { margin: 0; font-size: 14px; }
  .employee-desktop-contacts { display: none; }
  .employee-information-grid, .employee-data-grid, .employee-data-grid-two { grid-template-columns: minmax(0, 1fr); }
  .employee-panel-heading h2 { font-size: 18px; }
  dt, .employee-personal-column dt { font-size: 14px; color: #000; }
  dd { font-size: 16px; color: #000; }
  .employee-detail-page .text-secondary { color: #000 !important; }
  .employee-status-card { gap: 8px; }
  .employee-status-value { font-size: 14px; color: #000 !important; }
  .employee-employment-summary { display: grid; grid-template-columns: minmax(0, 1fr) auto; }
  .employee-employment-summary .employee-monthly-label { margin-left: 0; padding-left: 0; border-left: 0; }
  .employee-monthly-value { white-space: normal; overflow-wrap: anywhere; font-size: 16px; }
  .employee-specialization { font-size: 14px; color: #000; overflow-wrap: anywhere; max-width: 100%; }
  .employee-documents { padding: 0; }
  .employee-documents-heading { padding: 14px; }
  .document-actions, .document-actions > .btn { width: 100%; }
  .employee-document-count { font-size: 14px; color: #000; }
  /* новый код chat: компактные документы в одну строку с обрезкой длинных названий */
  .employee-documents .table-responsive { overflow: visible; padding: 0 10px 10px; }
  .employee-document-table { display: block; width: 100%; font-size: 12px; }
  .employee-document-table thead { display: none; }
  .employee-document-table tbody { display: grid; gap: 4px; }
  /* новый код chat: заголовок группы занимает всю ширину мобильного списка */
  .employee-document-table tbody + tbody {margin-top:12px;}
  .employee-document-table .document-group-heading {display:block;border:0;padding:0;overflow:hidden;}
  .employee-document-table .document-group-heading th {display:block;width:100%;padding:5px 10px;border:0;border-radius:6px;} /* новый код chat: компактный заголовок на телефоне */
  .employee-document-table tr { display: grid; grid-template-columns: minmax(0, .65fr) minmax(0, 1.35fr) 50px max-content; align-items: center; gap: 6px; padding: 5px 6px; border: 1px solid var(--bs-border-color); border-radius: 6px; }
  .employee-document-table td { display: block; min-width: 0; padding: 0; border: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .employee-document-table td:first-child { display: none; }
  .employee-document-table td[data-label]::before { display: none; }
  .employee-file-link { display: flex; min-width: 0; width: 100%; min-height: 32px; gap: 4px; align-items: center; color: #000; font-size: 12px; }
  .employee-file-link span { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .employee-file-link i { flex-shrink: 0; font-size: 13px; }
  .document-date-desktop { display: none; }
  .document-date-mobile { display: inline; font-size: 11px; font-variant-numeric: tabular-nums; }
  .employee-document-table .btn { width: 28px; min-width: 28px; height: 28px; min-height: 28px; padding: 0; font-size: 12px; border-radius: 5px; }
  .employee-document-table .spinner-border { width: 12px; height: 12px; }
  .employee-empty-state { font-size: 16px; color: #000; }
}
</style>
