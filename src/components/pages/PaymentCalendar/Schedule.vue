<script setup>
import {ref,watch,inject,onUnmounted} from 'vue'
import api from '../../../api'
import {periods,weekdays,date} from './finance.js'
const rule=defineModel()
const props=defineProps({start:String})
const {path,through}=inject('finance')
const end=ref(rule.value.Count?'count':rule.value.Until?'date':'never')
const mode=ref(rule.value.Week?'week':rule.value.Day?'day':'last')
const preview=ref([])
watch(mode,m=>{
 rule.value.Week=m==='week'?1:0
 rule.value.Day=m==='day'?+props.start.slice(-2):0
})
watch(end,m=>{
 rule.value.Count=m==='count'?5:0
 rule.value.Until=m==='date'?props.start:''
})
let timer,version=0
watch([rule,()=>props.start],()=>{
 const token=++version
 clearTimeout(timer)
 timer=setTimeout(async()=>{
  try{
   const {data}=await api.post(path,{Action:'preview',Rule:{...rule.value,Plan:{Date:props.start}}},{params:{through:through.value}})
   if(token===version)preview.value=data||[]
  }catch{if(token===version)preview.value=[]}
 },220)
},{deep:true,immediate:true})
onUnmounted(()=>clearTimeout(timer))
</script>
<template>
 <div class="bg-light border rounded p-2">
  <div class="row g-2">
   <label class="col-sm-8">Повторять<select v-model="rule.Period" class="form-select form-select-sm"><option v-for="(label,k) in periods" :key="k" :value="k">{{label}}</option></select></label>
   <label class="col-sm-4">Через каждые N периодов<input v-model.number="rule.Every" type="number" min="1" max="999" required class="form-control form-control-sm"></label>
   <div v-if="rule.Period==='week'" class="col-12 d-flex gap-1">
    <button v-for="n in 7" :key="n" type="button" class="btn btn-sm" :class="(rule.Days&(1<<(n%7)))?'btn-primary':'btn-outline-secondary'" @click="rule.Days^=1<<(n%7)">{{weekdays[n%7]}}</button>
   </div>
   <template v-else-if="rule.Period!=='day'">
    <label class="col-sm-6">День платежа<select v-model="mode" class="form-select form-select-sm"><option value="day">Число месяца</option><option value="last">Последний день</option><option value="week">День недели</option></select></label>
    <label v-if="mode==='day'" class="col-sm-6">Число<input type="number" min="1" max="31" required v-model.number="rule.Day" class="form-control form-control-sm"></label>
    <template v-if="mode==='week'"><label class="col-6 col-sm-3">Неделя<input type="number" min="1" max="5" required v-model.number="rule.Week" class="form-control form-control-sm"></label>
    <label class="col-6 col-sm-3">День<select v-model="rule.Weekday" class="form-select form-select-sm"><option v-for="(w,i) in weekdays" :key="w" :value="i">{{w}}</option></select></label></template>
   </template>
   <label class="col-sm-6">Выходные<select v-model="rule.Weekend" class="form-select form-select-sm"><option value="">Не переносить</option><option value="prev">На предыдущий рабочий день</option><option value="next">На следующий рабочий день</option></select></label>
   <label class="col-sm-6">Окончание<select v-model="end" class="form-select form-select-sm"><option value="never">Бессрочно</option><option value="date">До даты включительно</option><option value="count">После N повторений</option></select></label>
   <label v-if="end==='date'" class="col-sm-6">До<input type="date" :min="start" required v-model="rule.Until" class="form-control form-control-sm"></label>
   <label v-if="end==='count'" class="col-sm-6">Повторений<input type="number" min="1" required v-model.number="rule.Count" class="form-control form-control-sm"></label>
   <div class="col-12 text-secondary">Ближайшие даты · {{preview.map(date).join(', ')||'Нет будущих дат'}}</div>
  </div>
 </div>
</template>
