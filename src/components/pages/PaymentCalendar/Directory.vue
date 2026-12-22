<script setup>
import {inject} from 'vue'
import {date,fmt} from './finance.js'
defineProps({accounts:Boolean})
const {data,can,book,end,name,open}=inject('finance')
</script>
<template>
 <div class="d-flex flex-wrap gap-2 align-items-center mb-3">
  <strong>{{accounts?'Счета организации':'Статьи поступлений и расходов'}}</strong>
  <template v-if="can('manage')&&(!accounts||data.Balance)">
   <button class="btn btn-sm btn-outline-primary ms-auto" @click="open(accounts?'account':'category')">+ {{accounts?'Добавить счёт':'Добавить статью'}}</button>
   <button v-if="accounts&&data.Accounts.length" class="btn btn-sm btn-outline-secondary" @click="open('adjust')">Корректировка</button>
   <button v-if="accounts&&data.Accounts.length>1" class="btn btn-sm btn-outline-secondary" @click="open('transfer')">Перевод</button>
  </template>
 </div>
 <div class="table-responsive border rounded"><table class="table table-sm mb-0">
 <template v-if="accounts">
  <thead class="table-light"><tr><th>Счёт</th><th>Организация</th><th>Тип</th><th>Факт на {{date(data.Today)}}</th><th>Прогноз на {{date(end)}}</th><th></th></tr></thead>
  <tbody><tr v-for="a in data.Accounts" :key="a.ID">
   <td>{{a.Name}} {{a.Archived?'· Архив':''}}<small class="d-block text-secondary">{{a.Bank}} {{a.Number}}</small></td>
   <td>{{a.Organization}}</td><td>{{a.Cash?'Наличные':'Банковский'}}</td>
   <td>{{data.Balance?fmt(book.balance(a.ID,data.Today,false)):'—'}}</td><td>{{data.Balance?fmt(book.balance(a.ID,end,true)):'—'}}</td>
   <td><button v-if="can('manage')&&data.Balance" class="btn btn-sm btn-outline-primary" @click="open('account',a)">Изменить</button></td>
  </tr></tbody>
 </template>
 <template v-else>
  <thead class="table-light"><tr><th>Наименование</th><th>Тип</th><th>Родительская статья</th><th></th></tr></thead>
  <tbody><tr v-for="a in data.Categories" :key="a.ID"><td>{{a.Name}} {{a.Archived?'· Архив':''}}</td><td>{{a.Income?'Поступление':'Расход'}}</td><td>{{name('Category',a.Parent)}}</td>
   <td><button v-if="can('manage')" class="btn btn-sm btn-outline-primary" @click="open('category',a)">Изменить</button></td></tr></tbody>
 </template>
 </table></div>
 <p v-if="!(accounts?data.Accounts:data.Categories).length" class="text-secondary my-3">Записей пока нет</p>
 <template v-if="accounts&&data.Adjustments.length">
  <h2 class="fs-6 mt-4">История корректировок и переводов</h2>
  <div v-for="a in data.Adjustments.slice().reverse()" :key="a.ID" class="border-bottom py-2">{{date(a.Date)}} · {{name('Account',a.Account)}} {{a.Target?'→ '+name('Account',a.Target):''}} · {{fmt(a.Amount)}} ₽ · {{a.Comment}}</div>
 </template>
</template>
<style scoped>td,th{padding:9px}</style>
