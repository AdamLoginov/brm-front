<template>
    <section class="machinery">
        <div class="d-flex flex-wrap gap-2 mb-3 filters">
            <input v-model.trim="search" type="search" class="form-control form-control-sm" placeholder="Наименование, номер или место" aria-label="Поиск спецтехники">
            <select v-model="condition" class="form-select form-select-sm" aria-label="Состояние">
                <option value="">Все состояния</option>
                <option v-for="(item,key) in states" :key="key" :value="key">{{ item.label }}</option>
            </select>
            <select v-if="!agreementID" v-model="filter" class="form-select form-select-sm" aria-label="Договор">
                <option value="">Все договоры</option>
                <option :value="null">Без договора</option>
                <option v-for="a in agreements" :key="a.ID" :value="a.ID">{{ label(a) }}</option>
            </select>
            <button class="btn btn-sm btn-outline-primary text-nowrap" :disabled="busy || loading || !!error" @click="edit()">
                <i class="bi bi-plus-lg"></i> Добавить спецтехнику
            </button>
        </div>
        <div v-if="error" class="alert alert-danger" role="alert">{{ error }} <button class="btn btn-sm btn-outline-danger" @click="load">Повторить</button></div>
        <div v-else-if="loading" class="text-secondary py-3" role="status">Загрузка…</div>
        <div v-else class="table-responsive border rounded-3 bg-white">
            <table class="table table-hover align-middle mb-0">
                <thead class="table-light"><tr>
                    <th>№</th><th>Наименование</th><th>Номер</th><th>Состояние</th><th>Договор</th>
                    <th>Местонахождение</th><th>Комментарий</th><th class="text-end">Действия</th>
                </tr></thead>
                <tbody>
                    <tr v-for="(row,i) in visible" :key="row.ID">
                        <td class="text-secondary">{{ i+1 }}</td>
                        <td class="fw-semibold">{{ row.name }}</td>
                        <td>{{ row.number || '—' }}</td>
                        <td><span class="badge rounded-pill" :class="states[row.condition].color">{{ states[row.condition].label }}</span></td>
                        <td><router-link v-if="row.agreement_id" :to="{name:'agreement',params:{id:row.agreement_id}}">{{ names.get(row.agreement_id) || 'Договор № '+row.agreement_id }}</router-link><span v-else>—</span></td>
                        <td>{{ row.location || '—' }}</td><td class="comment">{{ row.comment || '—' }}</td>
                        <td class="text-end">
                            <button class="btn btn-sm border-0 text-secondary" :aria-label="'Действия для '+row.name" :disabled="busy" @click="actions($event,row)"><i class="bi bi-three-dots-vertical"></i></button>
                        </td>
                    </tr>
                    <tr v-if="!visible.length"><td colspan="8" class="text-center text-secondary py-4">{{ rows.length ? 'По заданным фильтрам ничего не найдено' : 'Спецтехника пока не добавлена' }}</td></tr>
                </tbody>
            </table>
        </div>
        <Teleport to="body">
            <div v-if="menu" class="dropdown-menu show position-fixed shadow-sm" :style="menu.style" @click.stop>
                <button class="dropdown-item" @click="edit(menu.row)"><i class="bi bi-pencil me-2"></i>Изменить</button>
                <button class="dropdown-item text-danger" @click="remove(menu.row)"><i class="bi bi-trash me-2"></i>Удалить</button>
            </div>
            <div ref="dialog" class="modal" tabindex="-1" aria-labelledby="machinery-title">
                <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
                    <form class="modal-content" @submit.prevent="save">
                        <div class="modal-header">
                            <h2 id="machinery-title" class="modal-title fs-6 fw-semibold">{{ record ? 'Изменить спецтехнику' : 'Добавить спецтехнику' }}</h2>
                            <button type="button" class="btn-close" aria-label="Закрыть" :disabled="busy" @click="modal.hide()"></button>
                        </div>
                        <div class="modal-body row g-3 m-0 pt-0">
                            <div v-if="problem" class="alert alert-danger mb-0" role="alert">{{ problem }}</div>
                            <label class="col-12">Наименование *
                                <input v-model="form.name" required maxlength="255" class="form-control form-control-sm mt-1">
                            </label>
                            <label class="col-sm-6">Номер
                                <input v-model="form.number" maxlength="100" class="form-control form-control-sm mt-1">
                            </label>
                            <label class="col-sm-6">Состояние *
                                <select v-model="form.condition" required class="form-select form-select-sm mt-1">
                                    <option v-for="(item,key) in states" :key="key" :value="key">{{ item.label }}</option>
                                </select>
                            </label>
                            <label class="col-12">Договор
                                <select v-model="form.agreement_id" class="form-select form-select-sm mt-1">
                                    <option :value="null">Без договора</option>
                                    <option v-for="a in agreements" :key="a.ID" :value="a.ID">{{ label(a) }}</option>
                                </select>
                            </label>
                            <label class="col-12">Местонахождение
                                <input v-model="form.location" maxlength="255" class="form-control form-control-sm mt-1">
                            </label>
                            <label class="col-12">Комментарий
                                <textarea v-model="form.comment" rows="3" maxlength="2000" class="form-control form-control-sm mt-1"></textarea>
                            </label>
                        </div>
                        <div class="modal-footer bg-light">
                            <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="busy" @click="modal.hide()">Отмена</button>
                            <button class="btn btn-sm btn-primary" :disabled="busy || !form.name.trim()">Сохранить</button>
                        </div>
                    </form>
                </div>
            </div>
        </Teleport>
    </section>
</template>

<script setup>
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { Modal } from 'bootstrap/dist/js/bootstrap.bundle.min.js';
import api from '../../../api';
import { canAccess } from '../../../utils/agreementAccess';

const states = {
    good: {label:'Хорошее', color:'text-bg-success'},
    issues: {label:'Есть проблемы', color:'text-bg-warning'},
    broken: {label:'Сломано', color:'text-bg-danger'},
};
const route = useRoute();
const agreementID = computed(()=>Number(route.params.id) || null);
const rows = ref([]), agreements = ref([]), search = ref(''), condition = ref(''), filter = ref('');
const busy = ref(false), loading = ref(false), error = ref(''), problem = ref('');
const dialog = ref(null), record = ref(null), menu = ref(null);
const empty = () => ({name:'',number:'',condition:'good',agreement_id:agreementID.value || filter.value || null,location:'',comment:''});
const form = ref(empty());
const label = a => a.short_name || a.name || 'Договор № '+a.ID;
const names = computed(()=>new Map(agreements.value.map(a=>[a.ID,label(a)])));
const visible = computed(()=>rows.value.filter(r=>
    (!condition.value || condition.value===r.condition) &&
    (filter.value==='' || filter.value===r.agreement_id) &&
    [r.name,r.number,r.location,r.comment].join(' ').toLowerCase().includes(search.value.toLowerCase())));
let modal, revision=0;
async function load(){
    const token=++revision;
    error.value='';
    loading.value=true;
    try {
        const [list,contracts]=await Promise.all([
            api.get('/machinery',{params:{agreement_id:agreementID.value}}), api.get('/agreements')
        ]);
        if(token!==revision) return;
        rows.value=list.data || [];
        agreements.value=(contracts.data || []).filter(a=>canAccess(a.ID,'tools')).sort((a,b)=>label(a).localeCompare(label(b),'ru',{numeric:true}));
    } catch {
        if(token===revision) error.value='Не удалось загрузить спецтехнику.';
    } finally {
        if(token===revision) loading.value=false;
    }
}
function closeMenu(){menu.value=null;}
function actions(event,row){
    event.stopPropagation();
    if(menu.value?.row===row) return closeMenu();
    const rect=event.currentTarget.getBoundingClientRect();
    menu.value={row,style:{right:Math.max(4,window.innerWidth-rect.right)+'px',
        ...(rect.bottom+100>window.innerHeight ? {bottom:window.innerHeight-rect.top+'px'} : {top:rect.bottom+'px'})}};
}
function escape(e){if(e.key==='Escape') closeMenu();}
onMounted(()=>{
    modal=new Modal(dialog.value);
    dialog.value.addEventListener('hide.bs.modal',e=>{if(busy.value) e.preventDefault();});
    window.addEventListener('click',closeMenu);
    window.addEventListener('keydown',escape);
    window.addEventListener('scroll',closeMenu,true);
    window.addEventListener('resize',closeMenu);
});
onBeforeUnmount(()=>{
    revision++;
    busy.value=false;
    modal.hide();
    modal.dispose();
    window.removeEventListener('click',closeMenu);
    window.removeEventListener('keydown',escape);
    window.removeEventListener('scroll',closeMenu,true);
    window.removeEventListener('resize',closeMenu);
});
watch(agreementID,()=>{
    closeMenu();
    modal?.hide();
    filter.value=condition.value=search.value='';
    load();
},{immediate:true});
function edit(row){
    closeMenu();
    problem.value='';
    record.value=row?.ID;
    const values=empty();
    if(row) for(const key of Object.keys(values)) values[key]=row[key];
    form.value=values;
    modal.show();
}
async function save(){
    if(busy.value || !form.value.name.trim()) return;
    busy.value=true;
    try {
        if(record.value) await api.put('/machinery/'+record.value,form.value);
        else await api.post('/machinery',form.value);
    } catch(e){
        problem.value=typeof e.response?.data==='string' ? e.response.data : 'Не удалось сохранить спецтехнику.';
        return;
    } finally {busy.value=false;}
    modal.hide();
    await load();
}
async function remove(row){
    closeMenu();
    if(busy.value || !confirm('Удалить спецтехнику «'+row.name+'»?')) return;
    busy.value=true;
    try {
        await api.delete('/machinery/'+row.ID);
        await load();
    } catch {error.value='Не удалось удалить запись.';}
    finally {busy.value=false;}
}
</script>

<style scoped>
.machinery,.modal-body {font-size:13px}
.filters input {flex:2 1 240px}
.filters select {flex:1 1 180px;min-width:0}
th,td {padding:.65rem;overflow-wrap:anywhere}
th {white-space:nowrap}
td:not(:first-child,:last-child) {min-width:105px;max-width:320px}
td.comment {white-space:pre-wrap;min-width:165px}
.badge {font-size:12px;font-weight:500}
.dropdown-menu {font-size:13px}
</style>
