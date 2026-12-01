<!-- --------- новый код chat: единицы измерения, цеха, блоки и позиции -->
<template><WorkOrderDialog title="Справочники книги нарядов" :busy="busy" @close="$emit('close')">
    <div v-if="error" class="alert alert-danger" role="alert">{{ error }}</div>
    <nav class="nav nav-pills gap-1 mb-3"><button v-for="tab in tabs" :key="tab.key" type="button" class="nav-link py-1" :class="{active:kind===tab.key}" :disabled="busy" @click="kind=tab.key; reset()">{{ tab.name }}</button></nav>
    <p v-if="kind==='units'" class="text-secondary">Единицы измерения общие для всех договоров.</p>
    <form @submit.prevent="save" class="border rounded-3 p-3 mb-3"><fieldset :disabled="busy" class="border-0 p-0">
        <div class="row g-2">
            <div v-if="kind==='blocks'" class="col-md-5"><label class="form-label">Цех</label><select v-model="form.workshop_id" required class="form-select form-select-sm"><option :value="0" disabled>Выберите цех</option><option v-for="s in refs.workshops" :key="s.ID" :value="s.ID">{{ s.name }}</option></select></div>
            <div v-if="kind==='positions'" class="col-md-5"><label class="form-label">Блок · цех</label><select v-model="form.block_id" required class="form-select form-select-sm"><option :value="0" disabled>Выберите блок</option><option v-for="b in refs.blocks" :key="b.ID" :value="b.ID">{{ b.name }} · {{ shopName(b.workshop_id) }}</option></select></div>
            <div v-if="kind==='positions'" class="col-md-2"><label class="form-label">№ позиции</label><input v-model="form.number" required maxlength="50" class="form-control form-control-sm"></div>
            <div class="col"><label class="form-label">Наименование</label><input v-model="form.name" required maxlength="200" class="form-control form-control-sm"></div>
        </div>
        <p v-if="movingPosition" class="form-text mb-0">При сохранении все работы этой позиции перейдут в выбранный блок.</p> <!-- новый код chat -->
        <!-- --------- новый код chat: подписанты ведомости настраиваются для выбранного цеха -->
        <details v-if="kind==='workshops'" :key="editing" :open="!!editing" class="signer-settings border rounded-3 mt-3">
            <summary class="px-3 py-2 fw-semibold">Подписанты ведомости</summary>
            <div class="border-top p-3">
                <fieldset>
                    <legend class="signer-heading">Утверждаю</legend>
                    <div class="row g-2">
                        <label class="col-sm-7">Должность<input v-model="signerDraft.approver.position" class="form-control form-control-sm mt-1"></label>
                        <label class="col-sm-5">ФИО<input v-model="signerDraft.approver.name" class="form-control form-control-sm mt-1"></label>
                    </div>
                </fieldset>
                <fieldset class="mt-3">
                    <legend class="signer-heading">Подписи под таблицей</legend>
                    <div v-for="(signer, index) in signerDraft.signers" :key="signer.key" class="signer-row border rounded-2 p-2 mb-2">
                        <div class="d-flex justify-content-between align-items-center mb-1">
                            <span class="fw-semibold">Подписант {{ index+1 }}</span>
                            <div class="btn-group btn-group-sm" :aria-label="'Действия с подписантом '+(index+1)" role="group">
                                <button type="button" class="btn btn-outline-secondary" title="Переместить выше" :aria-label="'Переместить подписанта '+(index+1)+' выше'" :disabled="index===0" @click="moveSigner(index,-1)"><i class="bi bi-arrow-up" aria-hidden="true"></i></button>
                                <button type="button" class="btn btn-outline-secondary" title="Переместить ниже" :aria-label="'Переместить подписанта '+(index+1)+' ниже'" :disabled="index===signerDraft.signers.length-1" @click="moveSigner(index,1)"><i class="bi bi-arrow-down" aria-hidden="true"></i></button>
                                <button type="button" class="btn btn-outline-danger" title="Убрать из списка" :aria-label="'Убрать подписанта '+(index+1)" @click="removeSigner(index)"><i class="bi bi-trash" aria-hidden="true"></i></button>
                            </div>
                        </div>
                        <div class="row g-2">
                            <label class="col-sm-7">Должность<input v-model="signer.position" :aria-label="'Должность подписанта '+(index+1)" class="form-control form-control-sm mt-1"></label>
                            <label class="col-sm-5">ФИО<input v-model="signer.name" :aria-label="'ФИО подписанта '+(index+1)" class="form-control form-control-sm mt-1"></label>
                        </div>
                    </div>
                    <button type="button" class="btn btn-sm btn-outline-primary" @click="signerDraft.signers.push(newSigner())"><i class="bi bi-plus-lg me-1" aria-hidden="true"></i>Добавить подписанта</button>
                </fieldset>
            </div>
        </details>
        <!-- --------- конец нового кода chat -->
        <div class="d-flex gap-2 mt-3"><button class="btn btn-primary btn-sm">{{ editing ? 'Сохранить' : 'Добавить' }}</button><button v-if="editing" type="button" class="btn btn-outline-secondary btn-sm" @click="reset">Отмена</button></div>
    </fieldset></form>
    <div class="list-group"><div v-for="row in refs[kind]" :key="row.ID" class="list-group-item d-flex gap-2 align-items-start"><div class="me-auto text-break"><strong>{{ kind==='positions' ? row.number+' · ' : '' }}{{ row.name }}</strong><div class="text-secondary small">{{ description(row) }}</div></div><button class="btn btn-outline-secondary btn-sm" :disabled="busy" @click="edit(row)">Изменить</button><button class="btn btn-outline-danger btn-sm" :disabled="busy" @click="remove(row)">Удалить</button></div></div>
    <p v-if="!refs[kind].length" class="text-secondary">Записей пока нет.</p>
</WorkOrderDialog></template>
<script setup>
import { ref, reactive, computed } from 'vue'; import api from '../../../api'; import WorkOrderDialog from './WorkOrderDialog.vue'; import { workError } from './workOrderHelpers';
const props=defineProps({agreementId:[String,Number],refs:Object}); const emit=defineEmits(['close','changed']);
const tabs=[{key:'workshops',name:'Цеха'},{key:'blocks',name:'Блоки'},{key:'positions',name:'Позиции'},{key:'units',name:'Единицы'}];
const kind=ref('workshops'),editing=ref(null),busy=ref(false),error=ref('');const form=reactive({name:'',number:'',workshop_id:0,block_id:0});
const movingPosition = computed(() => kind.value === 'positions' && editing.value && props.refs.positions.find(p => p.ID === editing.value)?.block_id !== form.block_id); // новый код chat
// --------- новый код chat: черновик принадлежит форме и не изменяет данные справочника до сохранения
let signerKey=0;
function signerFields(value) {
    return {position:value?.position||'', name:value?.name||''};
}
function newSigner(value) {
    return {key:++signerKey, ...signerFields(value)};
}
function signerSettings(value) {
    return {approver:signerFields(value?.approver), signers:(value?.signers||[]).map(signerFields)};
}
const originalSigners=ref(signerSettings());
const signerDraft=ref(signerSettings());
function resetSigners(value) {
    originalSigners.value=signerSettings(value);
    signerDraft.value={approver:signerFields(value?.approver), signers:(value?.signers||[]).map(newSigner)};
}
function moveSigner(index,offset) {
    const list=signerDraft.value.signers;
    const [signer]=list.splice(index,1);
    list.splice(index+offset,0,signer);
}
function removeSigner(index) {
    const signer=signerDraft.value.signers[index];
    if ((signer.name||signer.position) && !confirm('Убрать подписанта из списка?')) return;
    signerDraft.value.signers.splice(index,1);
}
const reset=()=>{editing.value=null;Object.assign(form,{name:'',number:'',workshop_id:0,block_id:0});resetSigners();error.value='';};
// --------- конец нового кода chat
const shopName=id=>props.refs.workshops.find(s=>s.ID===id)?.name||'—';
const description=row=>kind.value==='blocks'?`${shopName(row.workshop_id)} · Позиции: ${props.refs.positions.filter(p=>p.block_id===row.ID).map(p=>p.number).join(', ')||'нет'}`:kind.value==='positions'?props.refs.blocks.find(b=>b.ID===row.block_id)?.name:'';
const edit=row=>{editing.value=row.ID;Object.assign(form,{name:row.name,number:row.number||'',workshop_id:row.workshop_id||0,block_id:row.block_id||0});resetSigners(row.statement_signers);error.value='';}; // новый код chat
// --------- новый код chat: переименование цеха не перезаписывает подписи, если их не правили
const save=async()=>{
    if(busy.value)return;
    busy.value=true;error.value='';
    try{
        const url=`/agreements/${props.agreementId}/work-references/${kind.value}`;
        const payload={...form};
        if(kind.value==='workshops'){
            const signers=signerSettings(signerDraft.value);
            if(!editing.value || JSON.stringify(signers)!==JSON.stringify(originalSigners.value)){
                payload.statement_signers=signers;
            }
        }
        if(editing.value) await api.patch(`${url}/${editing.value}`,payload);
        else await api.post(`${url}/create`,payload);
        const moved = movingPosition.value;
        reset();emit('changed', {positionMoved: moved}); // новый код chat: обновить работы открытой книги
    }catch(e){error.value=workError(e);}finally{busy.value=false;}
};
// --------- конец нового кода chat
const remove=async row=>{if(busy.value||!confirm(`Удалить «${row.name}»? Используемые записи удалить нельзя.`))return;busy.value=true;try{await api.delete(`/agreements/${props.agreementId}/work-references/${kind.value}/${row.ID}`);if(editing.value===row.ID)reset();emit('changed');}catch(e){error.value=workError(e);}finally{busy.value=false;}};
</script>
<style scoped>
/* --------- новый код chat: компактные поля подписей в стиле справочника */
.signer-settings { background: var(--bs-body-bg); }
.signer-settings summary { background: var(--bs-tertiary-bg); border-radius: inherit; cursor: pointer; }
.signer-settings[open] summary { border-radius: var(--bs-border-radius-lg) var(--bs-border-radius-lg) 0 0; }
.signer-heading { float: none; margin-bottom: 6px; font-size: 14px; font-weight: 600; }
.signer-row .btn { padding: 2px 6px; }
/* --------- конец нового кода chat */
</style>
<!-- --------- конец нового кода chat -->
