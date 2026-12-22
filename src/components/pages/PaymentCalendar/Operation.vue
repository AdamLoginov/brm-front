<script setup>
import {computed,ref,inject,watch} from 'vue'
import MultiSelect from '../../MultiSelect.vue'
import Modal from './Modal.vue'
import Schedule from './Schedule.vue'
import {fmt,date,cents,fields} from './finance.js'
import api from '../../../api'
const {modal,data,can,name,options,busy,warning,open,send,path,through,month}=inject('finance')
const {mode,row,regular,payment}=modal.value
const today=data.value.Today
const series=data.value.Series.find(s=>s.ID===row.Series)
const scope=ref(regular&&series?'all':'one')
const recurring=ref(!!regular)
const planned=mode==='save',paying=['pay','partial'].includes(mode),adjust=['adjust','transfer'].includes(mode)
const draft=ref({Date:planned&&!today.startsWith(month.value)?month.value+'-01':today,Income:false,Cash:false,Parent:0,...row})
if(paying)draft.value={Date:today,Account:row.Account,...payment}
const rule=ref(series?{...series}:{Period:'month',Every:1,Weekend:'',Day:+draft.value.Date.slice(-2),Week:0,Weekday:1,Days:1<<new Date(draft.value.Date).getUTCDay()})
const amount=ref(mode==='account'?(row.Opening||0)/100:paying?(payment?.Amount||row.Left)/100:row.Amount?row.Amount/100:'')
const done=ref(false),files=ref([]),reading=ref(false)
const title={save:row.Name&&row.ID||series?'Изменить платёж':'Новый платёж',view:'Карточка платежа',delete:'Удалить платёж',close:'Закрыть без оплаты',pay:'Исполнение платежа',partial:'Частичная оплата',move:'Перенести платёж',account:'Счёт организации',category:'Финансовая статья',adjust:'Корректировка остатка',transfer:'Перевод между счетами',pause:series?.Paused?'Возобновить серию':'Приостановить серию',finish:'Завершить серию'}[mode]
const repeating=computed(()=>planned&&(series?scope.value!=='one':recurring.value))
watch(scope,v=>{
 if(!series||!planned)return
 draft.value={...(v==='all'?series.Plan:row)}
 amount.value=draft.value.Amount/100
 if(v==='future')draft.value.Date=row.Origin
})
watch(()=>draft.value.Income,()=>{draft.value.Category=0;draft.value.Parent=0})
watch(()=>draft.value.Date,d=>{
 if(!series&&d&&rule.value.Day&&!rule.value.Week){
  rule.value.Day=+d.slice(-2)
  rule.value.Days=1<<new Date(d).getUTCDay()
 }
})
const attached=computed(()=>data.value.Files.filter(v=>v.Plan&&v.Plan===row.ID||v.Series&&v.Series===row.Series))
function choices(k){
 if(k==='Target'||k==='Account')return data.value.Accounts.filter(a=>!a.Archived&&(k!=='Target'||a.ID!==draft.value.Account))
 if(k==='Category')return options(k).filter(c=>!c.Archived&&c.Income===draft.value.Income)
 return options(k)
}
function close(){if(!busy.value&&!reading.value)modal.value=null}
function read(file){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader()
  reader.onload=()=>resolve({Name:file.name,Data:reader.result.split(',')[1]})
  reader.onerror=()=>reject(Error('Не удалось прочитать файл'))
  reader.readAsDataURL(file)
 })
}
async function download(v){
 try{
  const {data:blob}=await api.get(path,{params:{file:v.ID,through:through.value},responseType:'blob'})
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob);a.download=v.Name;a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }catch{warning.value='Не удалось скачать файл'}
}
async function save(){
 if(busy.value||reading.value)return
 const v={...draft.value}
 let cmd={ID:row.ID,Series:row.Series,Origin:row.Origin,Scope:scope.value,Action:mode}
 try{
  if(planned||paying||adjust){
   v.Amount=cents(amount.value)
   if(!v.Account||!v.Amount||mode!=='adjust'&&v.Amount<0)throw Error('Проверьте счёт и сумму')
  }
  if(mode==='account')cmd.Account={...v,Opening:cents(amount.value)}
  if(mode==='category')cmd.Category=v
  if(adjust){
   if(mode==='transfer'&&!v.Target)throw Error('Выберите счёт зачисления')
   cmd.Adjustment=v;cmd.Action='adjust'
  }
  if(paying){
   if(v.Amount>row.Left+(payment?.Amount||0)||mode==='partial'&&v.Amount>=row.Left)throw Error('Проверьте сумму исполнения')
   if(payment&&!confirm('Сохранить исправление оплаты?'))return
   cmd.Action='pay';cmd.Payment=v
  }
  if(planned||mode==='move'){
   cmd.Plan=v
   if(repeating.value)cmd.Rule=rule.value
   else cmd.Done=done.value
   if(files.value.reduce((n,f)=>n+f.size,0)>10*1024*1024)throw Error('Общий размер файлов до 10 МБ')
   reading.value=true
   cmd.Files=await Promise.all(files.value.map(read))
  }
  await send(cmd)
 }catch(e){warning.value=e.message}finally{reading.value=false}
}
function unpay(v){
 if(confirm('Удалить оплату '+fmt(v.Amount)+' ₽?'))send({Action:'unpay',ID:row.ID,Payment:v})
}
</script>
<template>
 <Modal :title="title" small @close="close">
  <form id="fin-form" class="row g-2" @submit.prevent="save">
   <strong v-if="!planned&&!['account','category'].includes(mode)">{{row.Name}}</strong>
   <div v-if="warning" class="alert alert-danger" role="alert">{{warning}}</div>
   <label v-if="series&&row.Origin&&['delete','save'].includes(mode)">Применить к
    <select class="form-select form-select-sm" v-model="scope"><option value="one">Только этот платёж</option><option value="future">Этот и все последующие</option><option value="all">Вся серия</option></select>
   </label>
   <div v-if="mode==='view'||paying" class="d-flex flex-wrap gap-3 bg-light p-2 rounded">
    <span>План · {{fmt(row.Amount)}} ₽</span><span>Оплачено · {{fmt(row.Paid)}} ₽</span><strong>Осталось · {{fmt(row.Left)}} ₽</strong>
   </div>
   <template v-if="mode==='view'">
    <div>{{date(row.Date)}} · {{row.Status}} · {{row.Income?'Поступление':'Расход'}}</div>
    <div v-for="k in ['Account','Agreement','Category','Supplier','Employee']" :key="k" class="col-sm-6">{{fields[k]}} · {{name(k,row[k])}}</div>
    <div>{{row.Comment}}</div>
    <strong>История оплат</strong>
    <div v-if="!row.payments.length" class="text-secondary">Оплат пока нет</div>
    <div v-for="p in row.payments" :key="p.ID" class="d-flex align-items-center gap-2">
     {{date(p.Date)}} · {{name('Account',p.Account)}} · {{fmt(p.Amount)}} ₽
     <template v-if="can('pay')"><button type="button" class="btn btn-sm btn-outline-primary ms-auto" @click="open('pay',row,{payment:p})">Исправить</button>
     <button type="button" class="btn btn-sm btn-outline-danger" @click="unpay(p)">Удалить</button></template>
    </div>
   </template>
   <label v-if="planned||['account','category'].includes(mode)" class="col-12">Наименование<input v-model.trim="draft.Name" required class="form-control form-control-sm"></label>
   <label v-if="planned||mode==='category'" class="col-sm-6">Тип<select v-model="draft.Income" class="form-select form-select-sm" :disabled="mode==='category'&&!!row.ID"><option :value="true">Поступление</option><option :value="false">Расход</option></select></label>
   <template v-if="mode==='account'">
    <label class="col-sm-6">Организация<input v-model.trim="draft.Organization" class="form-control form-control-sm" required></label>
    <label class="col-sm-6">Тип<select class="form-select form-select-sm" v-model="draft.Cash" required><option :value="false">Банковский</option><option :value="true">Наличные</option></select></label>
    <template v-if="!draft.Cash"><label class="col-sm-6">Банк<input v-model="draft.Bank" class="form-control form-control-sm"></label><label class="col-sm-6">Номер счёта<input v-model="draft.Number" class="form-control form-control-sm"></label></template>
   </template>
   <label v-if="mode==='category'" class="col-sm-6">Родительская статья<select v-model="draft.Parent" class="form-select form-select-sm"><option :value="0">Без группы</option><option v-for="c in choices('Category').filter(c=>!c.Parent&&c.ID!==row.ID)" :key="c.ID" :value="c.ID">{{c.Name}}</option></select></label>
   <label v-if="['category','account'].includes(mode)&&row.ID"><input type="checkbox" class="form-check-input" v-model="draft.Archived"> В архиве</label>
   <label v-if="planned||paying||adjust||['move','account'].includes(mode)" class="col-sm-6">
    {{mode==='account'?'Дата начального остатка':repeating?'Начало повторения':planned?'Плановая дата':'Дата'}}
    <input required type="date" class="form-control form-control-sm" v-model="draft.Date" :max="paying||adjust?today:'2200-12-31'" :disabled="mode==='account'&&!!row.ID">
   </label>
   <label v-if="planned||paying||adjust||mode==='account'" class="col-sm-6">{{mode==='account'?'Начальный остаток':mode==='adjust'?'Изменение (+/−)':'Сумма'}}, ₽
    <input required inputmode="decimal" class="form-control form-control-sm" v-model="amount" :disabled="mode==='account'&&!!row.ID">
   </label>
   <div v-for="k in planned?['Account','Agreement','Category','Supplier','Employee']:mode==='transfer'?['Account','Target']:paying||adjust?['Account']:[]" :key="k" class="col-sm-6">
    {{fields[k]||'Куда'}}
    <MultiSelect :options="choices(k)" :multiple="false" searchable plain-selection label-key="Name" :disabled="k==='Agreement'&&!!series" :model-value="draft[k]?[draft[k]]:[]" @update:model-value="draft[k]=$event[0]||0" placeholder="Выберите"/>
    <button v-if="draft[k]&&k!=='Account'&&!(k==='Agreement'&&series)" type="button" class="btn btn-link btn-sm p-0" @click="draft[k]=0">Очистить</button>
   </div>
   <label v-if="planned||adjust">Комментарий<textarea class="form-control form-control-sm" v-model="draft.Comment" :required="mode==='adjust'"></textarea></label>
   <div v-if="planned||mode==='view'"><button type="button" v-for="file in attached" :key="file.ID" class="btn btn-link btn-sm" @click="download(file)">{{file.Name}}</button></div>
   <template v-if="planned">
    <label>Файлы до 10 МБ<input type="file" multiple class="form-control form-control-sm" @change="files=[...$event.target.files]"></label>
    <div class="d-flex gap-3">
     <label v-if="can('repeat')&&!row.ID&&!series" class="form-check form-switch"><input type="checkbox" v-model="recurring" class="form-check-input">Регулярный платёж</label>
     <label v-if="can('pay')&&!repeating" class="form-check form-switch"><input type="checkbox" v-model="done" class="form-check-input">Исполнено</label>
    </div>
    <Schedule v-if="repeating" v-model="rule" :start="draft.Date"/>
   </template>
   <p v-if="['close','delete','finish','pause'].includes(mode)">Подтвердите действие «{{title}}». История исполненных платежей сохранится.</p>
  </form>
  <template #footer><button class="btn btn-sm btn-outline-secondary" :disabled="busy" @click="close">{{mode==='view'?'Закрыть':'Отмена'}}</button>
   <button v-if="mode!=='view'" class="btn btn-sm" :class="mode==='delete'?'btn-danger':'btn-primary'" form="fin-form" :disabled="busy||reading">{{mode==='delete'?'Удалить':'Сохранить'}}</button></template>
 </Modal>
</template>
