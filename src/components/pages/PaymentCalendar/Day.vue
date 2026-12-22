<script setup>
import {inject,computed} from 'vue'
import Modal from './Modal.vue'
import Actions from './Actions.vue'
import {shift,date,fmt,key} from './finance.js'
const {day,moveDay,book,name,data,open,can}=inject('finance')
const info=computed(()=>book.value.days(day.value,1)[0])
const entries=(i,planned)=>info.value.entries.filter(e=>e.planned===planned&&(i===0)===(e.n>0))
</script>
<template>
 <Modal :title="date(day)" @close="day=''">
  <template #head><button v-for="n in [-1,1]" :key="n" class="btn btn-sm btn-light" @click="moveDay(shift(day,n))">{{n<0?'‹':'›'}}</button></template>
  <section v-for="(label,i) in ['Плановые поступления','Плановые расходы']" :key="label" class="mb-3">
   <div class="d-flex align-items-center mb-2 gap-2"><strong>{{label}}</strong><span :class="i?'text-danger':'text-success'">{{fmt(info.flow[i])}} ₽</span>
    <button v-if="can('create')" class="ms-auto btn btn-sm btn-outline-primary" @click="open('save',{Date:day,Income:!i})">+ {{i?'Расход':'Поступление'}}</button></div>
   <div class="table-responsive border rounded"><table class="table table-sm mb-0">
    <thead class="table-light"><tr><th>Наименование</th><th>Контрагент</th><th>Счёт</th><th class="text-end">Сумма</th><th></th></tr></thead>
    <tbody><tr v-for="{row,id,n} in entries(i,true)" :key="key(row)">
     <td><i v-if="row.Late" class="bi bi-clock-history text-warning" :title="date(row.Date)"></i> {{row.Name}} <small v-if="row.Late">от {{date(row.Date)}}</small></td>
     <td>{{name('Supplier',row.Supplier)}}</td><td>{{name('Account',id)}}</td><td class="text-end">{{fmt(Math.abs(n))}}</td><td><Actions :row="row"/></td></tr>
     <tr v-if="!info.flow[i]"><td colspan="5" class="text-secondary text-center py-2">Нет операций</td></tr></tbody>
   </table></div>
   <div v-if="info.actual[i]" class="mt-2">Исполнено за день · {{fmt(info.actual[i])}} ₽
    <button v-for="(e,j) in entries(i,false)" :key="j" class="btn btn-sm btn-link" @click="open('view',e.row)">{{e.row.Name}} · {{fmt(Math.abs(e.n))}}</button>
   </div>
  </section>
  <strong v-if="data.Balance" :class="{'text-danger':info.total<0}">Прогноз на конец дня · {{fmt(info.total)}} ₽</strong>
 </Modal>
</template>
