<!-- новый код chat: просмотр сохранённого акта по прямой ссылке -->
<template>
    <div class="d-flex flex-wrap gap-2 my-3">
        <RouterLink class="btn btn-outline-secondary btn-sm" :to="back">К списку актов</RouterLink>
        <template v-if="act">
            <button class="btn btn-outline-primary btn-sm" :disabled="busy" @click="editing=true">Изменить</button>
            <button class="btn btn-outline-primary btn-sm" :disabled="busy" @click="download">Скачать Excel</button>
            <button class="btn btn-outline-danger btn-sm" :disabled="busy || !!act.transfer_id" :title="act.transfer_id?'Сначала снимите привязку в акте передачи':undefined" @click="remove">Удалить</button>
        </template>
    </div>
    <p v-if="error" class="alert alert-danger">{{ error }}</p>
    <!-- новый код chat: состояние сохранённых ведомостей-оснований -->
    <div v-if="act?.changes?.length" class="alert alert-warning"><strong>Данные изменились</strong>
        <div v-for="reason in act.changes" :key="reason">{{ reason }}</div>
        <button class="btn btn-outline-primary btn-sm mt-2" :disabled="busy" @click="refresh">Обновить</button>
    </div>
    <p v-if="act" class="small">Акт передачи: <RouterLink v-if="act.transfer_id" :to="{name:'agreement-transfer',params:{id:route.params.id,transferId:act.transfer_id}}">№ {{ act.transfer_number }} от {{ act.transfer_date.split('-').reverse().join('.') }}</RouterLink><span v-else>—</span></p>
    <CompletedActPaper v-if="act" :act="act"/>
    <p v-else-if="busy" class="text-secondary">Загрузка акта…</p>
    <CompletedActEditor v-if="editing && act" :agreement-id="route.params.id" :source="act" @saved="saved" @close="editing=false"/>
</template>
<script setup>
import {ref,computed,watch} from 'vue';
import {useRoute,useRouter} from 'vue-router';
import api from '../../../api';
import {workError} from './workOrderHelpers';
import {downloadAct} from './downloadAct';
import CompletedActPaper from './CompletedActPaper.vue';
import CompletedActEditor from './CompletedActEditor.vue';
const route=useRoute(),router=useRouter();
const base=computed(()=>'/agreements/'+route.params.id+'/work-orders/acts');
const back=computed(()=>({name:'agreement-documents',params:{id:route.params.id},query:{...route.query,tab:'acts'}}));
const act=ref(null),editing=ref(false),error=ref(''),busy=ref(false);
watch(()=>[route.params.id,route.params.actId],async([agreement,id],_,cleanup)=>{
    let current=true;cleanup(()=>{current=false;});
    act.value=null;editing.value=false;error.value='';
    if(!agreement || !id)return;
    busy.value=true;
    try{const {data}=await api.get(base.value+'/'+id);if(current)act.value=data;}
    catch(e){if(current)error.value=workError(e);}finally{if(current)busy.value=false;}
},{immediate:true});
async function saved(data){act.value={...act.value,...data};editing.value=false;await reload(data.id);}
async function reload(id){
    const url=base.value+'/'+id;
    try{const {data}=await api.get(url);if(base.value+'/'+route.params.actId===url)act.value=data;}
    catch(e){error.value=workError(e);}
}
async function refresh(){
    if(busy.value)return;
    const id=act.value.id;
    busy.value=true;error.value='';
    try{const {data}=await api.post(base.value+'/'+id+'/refresh');error.value=data.failures.join('; ');await reload(id);}
    catch(e){error.value=workError(e);}finally{busy.value=false;}
}
async function download(){
    busy.value=true;error.value='';
    try{await downloadAct(base.value,act.value);}catch(e){error.value=workError(e);}finally{busy.value=false;}
}
async function remove(){
    if(!confirm('Удалить акт № '+act.value.number+'?'))return;
    busy.value=true;error.value='';
    try{await api.delete(base.value+'/'+act.value.id);await router.replace(back.value);}catch(e){error.value=workError(e);}finally{busy.value=false;}
}
</script>
