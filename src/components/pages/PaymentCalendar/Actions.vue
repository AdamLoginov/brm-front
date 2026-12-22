<script setup>
import {inject,ref,useId} from 'vue'
const {open,can}=inject('finance')
const {row}=defineProps({row:Object})
const menu=ref(),id=useId()
function place(e){
 const r=e.currentTarget.getBoundingClientRect(),m=menu.value
 m.style.left=Math.max(4,r.right-215)+'px'
 m.style.top=Math.max(4,Math.min(innerHeight-320,r.bottom))+'px'
}
function choose(mode){
 menu.value.hidePopover()
 if(mode==='copy'){
  const {Name,Account,Supplier,Employee,Category,Agreement,Income,Amount,Comment}=row
  open('save',{Name,Account,Supplier,Employee,Category,Agreement,Income,Amount,Comment})
 }else open(mode,row)
}
</script>
<template>
 <button class="btn btn-sm btn-light" aria-label="Действия" :popovertarget="id" @click="place"><i class="bi bi-three-dots-vertical"></i></button>
 <div popover :id="id" ref="menu" class="border rounded-3 bg-white shadow p-1 m-0">
  <button class="dropdown-item" @click="choose('view')">Открыть</button>
  <template v-if="can('edit')&&(!row.Series||can('repeat'))&&!row.Paid&&!row.Closed">
   <button class="dropdown-item" @click="choose('save')">Изменить</button>
  </template>
  <button v-if="can('edit')&&row.Left&&(!row.Series||can('repeat'))" class="dropdown-item" @click="choose('move')">Перенести</button>
  <template v-if="can('pay')&&row.Left">
   <button class="dropdown-item" @click="choose('pay')">Отметить исполненным</button>
   <button class="dropdown-item" @click="choose('partial')">Частично исполнить</button>
   <button class="dropdown-item" @click="choose('close')">Закрыть без оплаты</button>
  </template>
  <button v-if="can('create')" class="dropdown-item" @click="choose('copy')">Создать копию</button>
  <button v-if="can('delete')&&!row.Paid&&(!row.Series||can('repeat'))" class="dropdown-item text-danger" @click="choose('delete')">{{row.Series?'Пропустить / удалить':'Удалить'}}</button>
 </div>
</template>
<style scoped>
[popover]{width:215px;max-height:90vh;overflow:auto;inset:auto}
button.dropdown-item{padding:6px 10px;border-radius:4px}button.dropdown-item:hover{background:#edf4ff}
</style>
