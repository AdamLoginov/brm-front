<script setup>
import {inject,ref,computed,watch} from 'vue'
import {fmt,date,key,periods} from './finance.js'
import Actions from './Actions.vue'
const {data,book,can,open,name}=inject('finance')
const section=ref(0),search=ref(''),page=ref(1),order=ref('Date'),direction=ref(1)
const regular=computed(()=>section.value===2)
const columns=computed(()=>regular.value?{Name:'Наименование',Period:'Периодичность',Amount:'Сумма',Date:'Следующий платёж',End:'Окончание',Status:'Статус'}:{Date:'Дата',Name:'Наименование',Category:'Статья',Agreement:'Договор',Account:'Счёт',Amount:'Сумма',Paid:'Оплачено',Left:'Остаток',Status:'Статус'})
const rows=computed(()=>{
 const next=new Map()
 for(const p of book.value.rows)if(p.Series&&p.Left&&p.Date>=data.value.Today&&(!next.has(p.Series)||next.get(p.Series)>p.Date))next.set(p.Series,p.Date)
 const all=regular.value?data.value.Series.filter(r=>book.value.match(r.Plan)&&r.Stop!==r.Plan.Date).map(r=>({
  ...r.Plan,ID:r.ID,rule:r,Period:periods[r.Period]+' × '+r.Every,Date:r.Paused?null:[next.get(r.ID),r.Next].filter(Boolean).sort()[0],End:r.Stop||r.Until?date(r.Stop||r.Until):r.Count?r.Count+' раз':'Бессрочно',
  Status:r.Paused?'Пауза':!next.has(r.ID)&&!r.Next?'Завершён':'Активен'
 })):book.value.rows.filter(p=>!!p.Left===!section.value)
 return all.filter(p=>[p.Name,p.Comment,name('Supplier',p.Supplier),p.Status].join(' ').toLowerCase().includes(search.value.trim().toLowerCase()))
 .sort((a,b)=>direction.value*String(cell(a,order.value)??'').localeCompare(String(cell(b,order.value)??''),'ru',{numeric:true}))
})
function cell(p,k){return ['Account','Agreement','Category'].includes(k)?name(k,p[k]):p[k]}
function sort(k){direction.value=k===order.value?-direction.value:1;order.value=k}
watch([section,search,book],()=>{page.value=1})
</script>
<template>
 <div class="d-flex flex-wrap gap-2 my-3"><button v-for="(label,i) in ['Незавершённые','Завершённые','Регулярные платежи']" :key="i" class="btn btn-sm" :class="section===i?'btn-primary':'btn-outline-secondary'" @click="section=i">{{label}}</button>
 <input v-model="search" class="form-control form-control-sm ms-auto" style="max-width:260px" placeholder="Поиск по названию или статусу"></div>
 <div class="table-responsive border rounded"><table class="table table-sm table-hover mb-0">
  <thead class="table-light"><tr><th v-for="(label,k) in columns" :key="k"><button class="btn btn-sm text-nowrap" @click="sort(k)">{{label}} {{order===k?(direction>0?'↑':'↓'):''}}</button></th><th></th></tr></thead>
  <tbody><tr v-for="p in rows.slice((page-1)*25,page*25)" :key="key(p)">
   <td v-for="(_,k) in columns" :key="k" class="px-2">
    <span v-if="['Amount','Left','Paid'].includes(k)" class="text-nowrap" :class="k==='Amount'?(p.Income?'text-success':'text-danger'):''">{{fmt(p[k])}}</span>
    <span v-else-if="k==='Date'" class="text-nowrap">{{date(p.Date)}}</span>
    <span v-else :class="{'text-warning-emphasis':k==='Status'&&p.Late}">{{cell(p,k)}}</span>
   </td>
   <td v-if="regular" class="text-nowrap">
    <template v-if="can('repeat')">
     <button v-if="can('edit')" class="btn btn-sm btn-link" @click="open('save',{...p.rule.Plan,Series:p.ID},{regular:true})">Изменить</button>
     <button v-if="p.Status!=='Завершён'" class="btn btn-sm btn-outline-secondary" @click="open('pause',{Series:p.ID,Name:p.Name})">{{p.rule.Paused?'Возобновить':'Пауза'}}</button>
     <button v-if="p.Status!=='Завершён'" class="btn btn-sm btn-link text-danger" @click="open('finish',{Series:p.ID,Name:p.Name})">Завершить</button>
    </template>
   </td><td v-else><Actions :row="p"/></td>
  </tr><tr v-if="!rows.length"><td colspan="10" class="py-3 text-center text-secondary">{{search?'Ничего не найдено':'Нет платежей для выбранных условий'}}</td></tr></tbody>
 </table></div>
 <div class="d-flex align-items-center gap-2 mt-2">Всего {{rows.length}} <button class="btn btn-sm btn-light" :disabled="page===1" @click="page--">‹</button>{{page}}<button class="btn btn-sm btn-light" :disabled="page*25>=rows.length" @click="page++">›</button></div>
</template>
