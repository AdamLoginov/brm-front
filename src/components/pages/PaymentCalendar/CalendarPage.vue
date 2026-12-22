<script setup>
import {computed,ref,provide,watch,onUnmounted} from 'vue'
import api from '../../../api'
import {employeeRights,accessRevision} from '../../../utils/agreementAccess'
import MultiSelect from '../../MultiSelect.vue'
import Calendar from './Calendar.vue'
import Directory from './Directory.vue'
import Plans from './Plans.vue'
import Day from './Day.vue'
import Operation from './Operation.vue'
import {fields,lists,ledger,iso,period,key,shift} from './finance.js'

const tabs=['Календарь','Плановые платежи','Счета','Финансовые статьи']
const tab=ref(0),month=ref(iso(new Date(Date.now()+28800000)).slice(0,7)),filters=ref({})
const data=ref(),day=ref(''),modal=ref(),busy=ref(false),loading=ref(false),error=ref(''),warning=ref('')
const can=k=>employeeRights.value['calendar_'+k]
const through=computed(()=>period([month.value,iso(new Date()).slice(0,7)].sort().pop(),13)+'-01')
const path='/payment-calendar'
let sequence=0
async function refresh(){
 if(!month.value)return
 const token=++sequence
 loading.value=true
 error.value=''
 try{
  const {data:v}=await api.get(path,{params:{through:through.value}})
  if(token!==sequence)return
  for(const k of ['Accounts','Plans','Payments','Categories','Adjustments','Employees','Agreements','Suppliers','Series','Files'])v[k]??=[]
  v.Organizations=[...new Set(v.Accounts.map(a=>a.Organization).filter(Boolean))].map(Name=>({ID:Name,Name}))
  v.Types=[{ID:1,Name:'Поступление'},{ID:2,Name:'Расход'}]
  data.value=v
 }catch(e){if(token===sequence){data.value=null;error.value=e.response?.data||'Не удалось загрузить календарь'}}
 finally{if(token===sequence)loading.value=false}
}
watch(month,refresh,{immediate:true})
watch(accessRevision,()=>{modal.value=null;day.value='';data.value=null;refresh()})
const timer=setInterval(()=>{if(data.value&&data.value.Today!==iso(new Date(Date.now()+28800000))&&!busy.value)refresh()},60000)
onUnmounted(()=>clearInterval(timer))
const book=computed(()=>ledger(data.value,filters.value))
const end=computed(()=>shift(period(month.value,1)+'-01',-1))
function options(k){return data.value[lists[k]]}
const names=computed(()=>Object.fromEntries(Object.keys(lists).map(k=>[k,new Map(options(k).map(a=>[a.ID,a.Name]))])))
function name(k,id){return names.value[k].get(id)||'—'}
function open(mode,row={},extra={}){
 warning.value=''
 modal.value={mode,row,...extra}
}
async function send(cmd){
 if(busy.value)return
 busy.value=true
 warning.value=''
 try{
  await api.post(path,cmd,{params:{through:through.value}})
  modal.value=null
  await refresh()
 }catch(e){warning.value=typeof e.response?.data==='string'?e.response.data:'Ошибка сохранения'}
 finally{busy.value=false}
}
function moveDay(d){
 day.value=d
 if(d&&d.slice(0,7)!==month.value)month.value=d.slice(0,7)
}
provide('finance',{data,can,book,month,end,modal,day,open,send,busy,warning,options,name,moveDay,path,through})
</script>
<template>
 <main class="container-fluid py-3 finance">
  <h1 class="fs-5 fw-semibold mb-2">Платёжный календарь</h1>
  <nav class="nav nav-tabs mb-3"><button v-for="(label,i) in tabs" :key="label" class="nav-link" :class="{active:tab===i}" @click="tab=i">{{ label }}</button></nav>
  <div v-if="error" class="alert alert-danger">{{error}} <button class="btn btn-sm btn-outline-danger" @click="refresh">Повторить</button></div>
  <div v-if="loading" role="status" class="text-secondary">Загрузка…</div>
  <template v-if="data">
   <div v-if="warning&&!modal" class="alert alert-danger">{{warning}}</div>
   <div v-if="tab<2" class="d-flex flex-wrap gap-2 mb-2 align-items-center">
    <div v-if="tab===0" class="btn-group">
     <button class="btn btn-sm btn-outline-secondary" :disabled="month==='1900-01'" aria-label="Предыдущий месяц" @click="month=period(month,-1)">‹</button>
     <input type="month" class="form-control form-control-sm rounded-0" min="1900-01" max="2198-12" :value="month" @change="$event.target.validity.valid&&$event.target.value&&(month=$event.target.value)">
     <button class="btn btn-sm btn-outline-secondary" :disabled="month==='2198-12'" aria-label="Следующий месяц" @click="month=period(month,1)">›</button>
    </div>
    <button v-if="tab===0" class="btn btn-sm btn-outline-secondary" @click="month=data.Today.slice(0,7)">Сегодня</button>
    <div v-if="can('create')" class="ms-auto d-flex gap-2 flex-wrap">
     <div v-for="Income in [true,false]" :key="String(Income)" class="btn-group">
      <button class="btn btn-sm" :class="Income?'btn-outline-success':'btn-outline-danger'" @click="open('save',{Income})">+ {{Income?'Поступление':'Расход'}}</button>
      <button v-if="can('repeat')" class="btn btn-sm dropdown-toggle dropdown-toggle-split" :class="Income?'btn-outline-success':'btn-outline-danger'" data-bs-toggle="dropdown" aria-label="Варианты"></button>
      <div class="dropdown-menu dropdown-menu-end"><button v-for="regular in [false,true]" :key="String(regular)" class="dropdown-item" @click="open('save',{Income},{regular})">{{regular?'Регулярн':'Планов'}}{{Income?'ое поступление':'ый расход'}}</button></div>
     </div>
    </div>
   </div>
   <div v-if="tab<2" class="filters mb-2">
    <MultiSelect v-for="(label,k) in fields" :key="k" :options="options(k)" label-key="Name" :placeholder="label" searchable plain-selection portal :model-value="filters[k]||[]" @update:model-value="filters[k]=$event"/>
    <button class="btn btn-sm btn-outline-secondary" @click="filters={}">Сбросить</button>
   </div>
   <Calendar v-if="tab===0"/>
   <Plans v-else-if="tab===1"/>
   <Directory v-else :key="tab" :accounts="tab===2"/>
   <Day v-if="day"/>
   <Operation v-if="modal" :key="modal.mode+key(modal.row)"/>
  </template>
 </main>
</template>
<style scoped>
.finance{font-size:13px;min-width:0}
.filters{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:6px}
.filters>*{min-width:0}
.finance :deep(.table){font-size:13px;vertical-align:middle}
.finance :deep(.dropdown-item){font-size:13px}
.finance :deep(.form-label){margin-bottom:4px;font-weight:500}
</style>
