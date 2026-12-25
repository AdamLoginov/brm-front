<template>
<Dialog title="История версий" :subtitle="row.Name" wide :busy="busy" @close="$emit('close')">
    <div v-if="error" class="alert alert-danger">{{error}}</div>
    <div class="table-responsive">
        <table class="table align-middle small">
            <thead class="table-light"><tr><th>Версия</th><th>Загружен</th><th>Автор</th><th>Размер</th><th>Комментарий</th><th></th></tr></thead>
            <tbody><tr v-for="v in versions" :key="v.Number">
                <td>v{{ v.Number }}</td><td>{{ new Date(v.Uploaded).toLocaleString('ru') }}</td><td>{{v.Author}}</td>
                <td class="text-nowrap">{{size(v.Size)}}</td><td class="text-break">{{v.Comment}}</td>
                <td class="text-nowrap text-end">
                    <button class="btn btn-sm btn-outline-primary" :disabled="busy" @click="act(v,false)">Скачать</button>
                    <button v-if="v.Number!==row.Version" class="btn btn-sm btn-outline-secondary ms-2" :disabled="busy" @click="act(v,true)">Восстановить</button>
                </td>
            </tr></tbody>
        </table>
    </div>
</Dialog>
</template>
<script setup>
import {ref,onMounted} from 'vue'
import Dialog from '../WorkOrderDialog.vue'
import api from '../../../../api'
import {message,original,save,size} from './archive'
const props=defineProps({base:String,row:Object})
const emit=defineEmits(['close'])
const versions=ref([]),busy=ref(false),error=ref('')
const url=props.base+'/'+props.row.ID
onMounted(async()=>{try{versions.value=(await api.get(url+'/versions')).data}catch(e){error.value=message(e)}})
async function act(v,restore){
    if(restore&&!confirm('Создать новую версию из v'+v.Number+'?'))return
    busy.value=true
    try{
        if(restore){await api.post(url+'/restore',{Version:v.Number});emit('close')}
        else save(await original(props.base,props.row.ID,v.Number),v.Original)
    }catch(e){error.value=message(e)}
    finally{busy.value=false}
}
</script>
