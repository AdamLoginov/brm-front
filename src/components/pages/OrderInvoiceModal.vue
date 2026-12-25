<template>
    <WorkOrderDialog class="purchase-dialog" :title="'Счёт к заказу № '+order.ID" compact icon="bi-receipt" :busy="saving" @close="emit('close')">
        <div v-if="order.attachment_id" class="mb-3">
            <button type="button" class="btn btn-link btn-sm p-0" @click="downloadAttachment({ID:order.attachment_id})">
                <i class="bi bi-download me-1"></i>Скачать текущий счёт
            </button>
            <small class="d-block text-secondary">Новый файл заменит текущий после успешной загрузки.</small>
        </div>
        <input ref="picker" hidden type="file" :disabled="saving" @change="choose($event.target.files);$event.target.value=''">
        <button type="button" class="drop w-100 rounded-3 p-4" :class="{over}" :disabled="saving"
            @click="picker.click()" @dragover.prevent="over=true" @dragleave="over=false" @drop.prevent="choose($event.dataTransfer.files)">
            <i class="bi fs-3 text-primary" :class="file?'bi-file-earmark-check':'bi-cloud-arrow-up'"></i>
            <strong class="d-block text-break mt-2">{{ file?.name || 'Выберите файл счёта' }}</strong>
            <span class="text-secondary">{{ file ? size+' · Выбрать другой файл' : 'или перетащите его сюда · до 64 МБ' }}</span>
        </button>
        <div v-if="error" class="text-danger mt-2" role="alert">{{ error }}</div>
        <template #footer>
            <button class="btn btn-sm btn-outline-secondary" :disabled="saving" @click="emit('close')">Отмена</button>
            <button class="btn btn-sm btn-primary" :disabled="saving || !file" @click="save">
                <i v-if="saving" class="spinner-border spinner-border-sm me-1"></i>{{ saving?'Загрузка…':order.attachment_id?'Заменить счёт':'Загрузить счёт' }}
            </button>
        </template>
    </WorkOrderDialog>
</template>
<script setup>
import {computed,ref} from 'vue'
import api from '../../api'
import {downloadAttachment} from '../../utils/downloadAttachment'
import WorkOrderDialog from './Agreement/WorkOrderDialog.vue'

const props=defineProps({order:{type:Object,required:true}})
const emit=defineEmits(['saved','close'])
const file=ref(null), picker=ref(null), saving=ref(false), error=ref(''), over=ref(false)
const size=computed(()=>Math.ceil(file.value.size/1024).toLocaleString('ru-RU')+' КБ')
function choose(files){
    over.value=false
    if(saving.value || !files.length)return
    file.value=null
    error.value=''
    if(files.length!==1)error.value='Выберите один файл.'
    else if(!files[0].size || files[0].size>64*1024*1024)error.value='Нужен непустой файл до 64 МБ.'
    else file.value=files[0]
}
async function save(){
    if(saving.value || !file.value)return
    saving.value=true
    error.value=''
    try {
        const data=new FormData()
        data.append('file',file.value)
        await api.post('/agreements/orders/'+props.order.ID+'/invoice',data)
        emit('saved')
    } catch(e) {
        error.value=e.response?.status===413?'Файл слишком большой для сервера.':'Не удалось загрузить счёт. Повторите попытку.'
    } finally { saving.value=false }
}
</script>
<style scoped>
.drop{border:1px dashed #9bb9e7;background:#f7faff;transition:background .16s}
.drop:hover,.drop.over{background:#e8f2ff;border-color:var(--bs-primary)}
.drop>*{pointer-events:none}
</style>
