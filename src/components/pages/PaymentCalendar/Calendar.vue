<script setup>
import {computed,inject,ref} from 'vue'
import {Tooltip} from 'bootstrap/dist/js/bootstrap.bundle.min.js'
import {weekdays,date,fmt,shift} from './finance.js'
const {month,data,book,moveDay}=inject('finance')
const show=ref(true)
const days=computed(()=>{
 const first=month.value+'-01',start=shift(first,-((new Date(first).getUTCDay()+6)%7))
 return book.value.days(start,shift(start,35).slice(0,7)===month.value?42:35)
})
function tip(v){
 const lines=[date(v.d),'План + '+fmt(v.flow[0])+' / − '+fmt(v.flow[1]),'Факт + '+fmt(v.actual[0])+' / − '+fmt(v.actual[1])]
 if(data.value.Balance){
  lines.push('Остатки по всем операциям выбранных счетов','На начало '+fmt(v.open)+' ₽','На конец '+fmt(v.total)+' ₽')
  if(v.total<0)lines.push('Нехватка '+fmt(-v.total)+' ₽')
  for(const a of book.value.accounts)lines.push(a.Name+' · '+fmt(v.balances.get(a.ID))+' ₽')
 }
 for(const {row} of v.late)lines.push(row.Name+' · '+date(row.Date)+' · просрочено '+((Date.parse(v.d)-Date.parse(row.Date))/86400000)+' дн.')
 return lines.join('\n')
}
const vTip={
 mounted(el,b){el.dataset.tip=b.value;new Tooltip(el,{title:()=>el.dataset.tip,customClass:'finance-tip',animation:false,popperConfig:cfg=>({...cfg,strategy:'fixed'}),trigger:'hover focus',container:'body'})},
 updated(el,b){el.dataset.tip=b.value},
 beforeUnmount(el){Tooltip.getInstance(el)?.dispose()}
}
</script>
<template>
 <div v-if="data.Balance" class="d-flex justify-content-end mb-2"><label class="form-check form-switch mb-0"><input type="checkbox" class="form-check-input" v-model="show">Остатки на счетах</label></div>
 <div v-if="!data.Accounts.length" class="alert alert-light border">Счета ещё не заведены. Добавьте первый счёт во вкладке «Счета».</div>
 <div class="table-responsive border rounded-3">
  <div class="grid">
   <strong v-for="i in 7" :key="i" class="bg-light text-center py-2">{{weekdays[i%7]}}</strong>
   <button v-for="(v,i) in days" :key="v.d" v-tip="tip(v)" class="cell" :class="{outside:!v.d.startsWith(month),weekend:i%7>4,gap:data.Balance&&show&&v.total<0}" @click="Tooltip.getInstance($event.currentTarget)?.hide();moveDay(v.d)">
    <span class="d-flex align-items-center justify-content-between"><b :class="{'bg-primary text-white':v.d===data.Today}">{{+v.d.slice(-2)}}</b><i v-if="v.late.length" class="bi bi-clock-history text-warning" aria-label="Просрочено"></i></span>
    <span class="text-success">{{v.flow[0]?'+ '+fmt(v.flow[0]):''}}</span>
    <span class="text-danger">{{v.flow[1]?'− '+fmt(v.flow[1]):''}}</span>
    <span v-if="show&&data.Balance" class="fw-semibold border-top mt-1 pt-1" :class="{'text-danger':v.total<0}">{{fmt(v.total)}}</span>
   </button>
  </div>
 </div>
</template>
<style scoped>
.grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));min-width:800px;background:#dce3ec;gap:1px}
.cell{background:white;border:0;text-align:right;padding:5px 9px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.cell span{display:block;min-height:19px}
.cell b{border-radius:50%;width:24px;line-height:24px;text-align:center}
.weekend{background:#f8f9fc}.outside{opacity:.68}.gap{background:#fff0f1}
.cell:hover,.cell:focus-visible{box-shadow:inset 0 0 0 2px #86b7fe}
:global(.finance-tip .tooltip-inner){white-space:pre-line;text-align:left;max-width:min(330px,90vw);overflow-wrap:anywhere;font-size:13px}
</style>
