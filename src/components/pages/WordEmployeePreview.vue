<template>
    <div style="width:min(100%,360px)">
        <MultiSelect v-model="selection" :options="people" label-key="label" :multiple="false" portal plain-selection
            placeholder="Выберите сотрудника" search-placeholder="Поиск по ФИО"/>
    </div>
    <span v-if="error" role="alert" class="text-danger small">{{ error }}</span>
    <span v-else-if="loading || !filling" class="small text-secondary">{{ loading?'Загрузка…':'Только для проверки. Данные не сохраняются в шаблоне.' }}</span>
</template>

<script setup>
import {onMounted,ref,watch} from 'vue'
import MultiSelect from '../MultiSelect.vue'
import api from '../../api'
import {employeeValues,fullName} from './wordEmployee.js'

import {employeeRights} from '../../utils/agreementAccess'
const props=defineProps({filling:Boolean,initialId:Number})
const emit=defineEmits(['values'])
const selection=ref(props.initialId?[props.initialId]:[]),people=ref([]),loading=ref(true),error=ref('')
onMounted(async()=>{
    try{
        const {data}=await api.get('/employee-options')
        people.value=(data || []).map(c=>({ID:c.ID,label:fullName(c)+' · № '+c.ID}))
            .sort((a,b)=>a.label.localeCompare(b.label,'ru'))
    }catch{error.value='Не удалось загрузить список сотрудников.'}
    finally{loading.value=false}
})
watch(()=>selection.value[0],async(id,previous,onCleanup)=>{
    const controller=new AbortController()
    onCleanup(()=>controller.abort())
    const {signal}=controller
    emit('values',null)
    error.value=''
    loading.value=!!id
    if(!id)return
    try{
        const {data}=await api.get('/employeescard/'+id+'/detail',{signal})
        let rate
        if(employeeRights.value.view_employee_salary)try{
            const response=await api.get('/employeescard/'+id+'/shift-rates',{signal})
            rate=response.data?.[0]?.rate
        }catch{
            if(signal.aborted)return
            rate='—'
            error.value='Не удалось загрузить ставку.'
        }
        const photo=data.employee_documents?.filter(doc=>doc.category_document_card?.category_name==='Фото').at(-1)
        const values=employeeValues(data,rate)
        if(!employeeRights.value.view_employee_salary){
            delete values['employee.salary_rate']
            delete values['employee.monthly_salary_kopecks']
        }
        if(!signal.aborted)emit('values',{...values,employeeId:id,photoId:photo?.ID || 0})
    }catch(e){
        if(!signal.aborted)error.value=e.response?.status===403?'Нет доступа к карточке.':'Не удалось загрузить карточку.'
    }finally{if(!signal.aborted)loading.value=false}
})
</script>
