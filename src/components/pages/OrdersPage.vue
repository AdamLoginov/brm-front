<template>
  <div class="orders pb-3">
    <section class="bg-white border rounded-3 p-3">
      <header class="d-flex align-items-center justify-content-between gap-2 flex-wrap mb-3">
        <div>
          <h1 class="mb-1">{{ products ? 'Товары' : 'Заказы' }} <span class="text-secondary">{{ entries.length }}</span></h1>
          <div class="text-secondary" v-if="agreement">Договор № {{ agreement.number || '—' }} · {{ agreement.short_name || agreement.name }}</div>
        </div>
        <button class="btn btn-primary btn-sm" @click="creating=true"><i class="bi bi-plus-lg me-1"></i>Создать заказ</button>
      </header>
      <div v-if="loading" role="status" class="text-center text-secondary py-4"><span class="spinner-border spinner-border-sm"></span> Загружаем заказы…</div>
      <div v-else-if="error" role="alert" class="alert alert-danger mb-0">{{ error }} <button class="btn btn-sm btn-outline-danger" @click="load">Повторить</button></div>
      <div v-else-if="!orders.length" class="text-center py-4">
        <i class="bi bi-cart3 fs-4 text-secondary"></i><p class="my-2">Заказов пока нет</p>
        <button class="btn btn-outline-primary btn-sm" @click="creating=true">Создать первый заказ</button>
      </div>
      <template v-else>
        <div class="stats rounded-3 mb-3">
          <button v-for="s in stats" :key="s.key" :style="{'--accent':s.color}" :aria-pressed="status===s.key" @click="status=s.key">
            <span class="d-block text-secondary"><i class="dot"></i>{{ products && !s.key ? 'Всего товаров' : s.key==='waiting'?'Ожидают оплаты':s.label }}</span>
            <strong>{{ s.count }}</strong> <span class="ms-2 text-nowrap">{{ money(s.cents) }}
              <i v-if="s.partial" class="bi bi-info-circle text-secondary" :title="partialHint" :aria-label="partialHint"></i>
            </span>
          </button>
        </div>
        <div class="filters mb-2">
          <div class="position-relative">
            <i class="bi bi-search position-absolute top-50 translate-middle-y ms-2 text-secondary"></i>
            <input v-model="search" type="search" class="form-control form-control-sm ps-4" aria-label="Поиск заказов" placeholder="Поиск по заказам, товарам и поставщикам">
          </div>
          <MultiSelect v-model="supplier" :options="suppliers" :multiple="false" searchable plain-selection portal
              label-key="name" search-key="name" placeholder="Все поставщики" search-placeholder="Поиск поставщика" aria-label="Поставщик"/>
          <select class="form-select form-select-sm" v-model="status" aria-label="Статус">
            <option v-for="s in statuses" :key="s.key" :value="s.key">{{ s.key?s.label:'Все статусы' }}</option>
          </select>
          <select class="form-select form-select-sm" v-model="period" aria-label="Период создания">
            <option value="">За всё время</option><option value="current">Текущий месяц</option>
            <option value="prev">Предыдущий месяц</option><option value="custom">Произвольный период</option>
          </select>
          <button class="btn btn-sm btn-outline-secondary" title="Сбросить фильтры" aria-label="Сбросить фильтры" @click="reset"><i class="bi bi-arrow-counterclockwise"></i></button>
        </div>
        <div v-if="period==='custom'" class="d-flex justify-content-end gap-2 mb-2 flex-wrap">
          <label>Создан с<input class="form-control form-control-sm" type="date" v-model="start" :max="end"></label>
          <label>по<input class="form-control form-control-sm" type="date" v-model="end" :min="start"></label>
        </div>
        <div v-if="!filtered.length" class="text-center text-secondary py-4">По выбранным условиям {{ products ? 'товаров' : 'заказов' }} нет <button class="btn btn-link btn-sm" @click="reset">Сбросить фильтры</button></div>
        <div v-else class="table-responsive">
          <table class="table register table-sm align-middle mb-0" :class="{'product-list':products}">
            <thead class="table-light"><tr>
              <th class="text-center">№</th><th>{{ products ? 'Товар' : 'Заказ' }}</th><th>Поставщик</th>
              <th :aria-sort="ascending?'ascending':'descending'"><button class="btn btn-link p-0 text-body text-decoration-none" @click="ascending=!ascending">Создан <i :class="ascending?'bi bi-arrow-up':'bi bi-arrow-down'"></i></button></th>
              <th>Доставка</th>
              <template v-if="products">
                <th class="text-end">Кол-во</th>
                <th class="text-end">Цена за ед.</th>
              </template>
              <th class="text-end">Сумма</th><th>Статус</th><th aria-label="Действия"></th>
            </tr></thead>
            <tbody v-for="(row,i) in pageRows" :key="row.key ?? row.order.ID">
              <tr class="line">
                <td class="text-center">{{ (page-1)*size+i+1 }}</td>
                <td>
                  <template v-if="row.product">
                    <button class="btn btn-link text-start p-0 clamp" aria-haspopup="dialog" @click="preview=row.parent">{{ row.product.name || 'Без названия' }}</button>
                    <small class="d-block text-secondary">{{ row.title }}</small>
                  </template>
                  <div v-else class="d-flex align-items-center gap-2">
                    <button class="btn btn-link text-start p-0 d-flex gap-2 align-items-center" aria-haspopup="dialog" @click="preview=row">
                      <span class="clamp" :title="row.title">{{ row.title }}</span>
                    </button>
                    <small class="text-nowrap text-secondary">{{ row.items.length }} поз.</small>
                  </div>
                </td>
                <td><RouterLink v-if="row.supplierRoute" :to="row.supplierRoute" class="clamp" :title="row.supplier">{{ row.supplier }}</RouterLink>
                  <span v-else class="clamp" :title="row.supplier">{{ row.supplier || '—' }}</span>
                  <a v-if="row.order.manager_card?.email" class="d-block text-secondary text-truncate small" :href="'mailto:'+row.order.manager_card.email">{{ row.order.manager_card.email }}</a>
                </td>
                <td>{{ dateText(row.created) }}</td><td>{{ row.delivery }}</td>
                <template v-if="row.product">
                  <td class="text-end text-nowrap">{{ row.product.quantity?.toLocaleString('ru-RU',{maximumFractionDigits:10}) ?? '—' }} {{ row.product.unit }}</td>
                  <td class="text-end text-nowrap">{{ row.product.price_order > 0 ? money(Math.round(row.product.price_order*100)) : '—' }}</td>
                </template>
                <td class="text-end text-nowrap fw-semibold">{{ money(row.cents) }} <i v-if="row.partial" :title="partialHint" :aria-label="partialHint" class="bi bi-info-circle text-secondary"></i></td>
                <td><span class="badge" :style="{background:row.status.bg,color:row.status.color}"><i class="bi me-1" :class="'bi-'+row.status.icon"></i>{{ row.status.label }}</span>
                  <small v-if="!products && row.receivedCount && row.receivedCount<row.items.length" class="d-block text-success mt-1">Получено {{ row.receivedCount }} из {{ row.items.length }}</small>
                  <small v-if="row.status.key==='received'" class="d-block mt-1" :style="{color:paymentStatus(row.order).color}">{{ paymentStatus(row.order).label }}</small>
                </td>
                <td><button class="btn btn-sm border-0 more" :aria-label="'Действия с заказом № '+row.order.ID" :aria-expanded="menuRow===row" @click="showMenu(row,$event)"><i class="bi bi-three-dots-vertical"></i></button></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-if="pages>1" class="d-flex gap-2 justify-content-end align-items-center mt-2">
          <button class="btn btn-light btn-sm" :disabled="page===1" @click="page--">Назад</button>{{ page }} из {{ pages }}
          <button class="btn btn-light btn-sm" :disabled="page===pages" @click="page++">Далее</button>
        </div>
      </template>
    </section>
    <div popover="auto" ref="menu" class="order-menu border rounded-3 bg-white py-1 shadow-sm" @toggle="$event.newState==='closed' && (menuRow=null)">
      <template v-if="menuRow">
        <button class="dropdown-item" @click="action('preview')"><i class="bi bi-box-seam"></i>Открыть заказ</button>
        <button class="dropdown-item" @click="action('invoice')"><i class="bi bi-receipt"></i>{{ menuRow.order.status?'Добавить':'Изменить' }} счёт</button>
        <button v-if="!menuRow.order.is_paid" class="dropdown-item" @click="action('pay')"><i class="bi bi-check-circle"></i>Отметить оплаченным</button>
        <button class="dropdown-item" @click="action('status')"><i class="bi bi-arrow-repeat"></i>Изменить статус</button>
        <button class="dropdown-item" @click="action('edit')"><i class="bi bi-pencil"></i>Редактировать</button>
      </template>
        <button class="dropdown-item text-danger border-top" @click="action('delete')"><i class="bi bi-trash"></i>Удалить заказ</button>
    </div>
    <WorkOrderDialog v-if="pay" :title="deleting?'Удалить заказ № '+pay.order.ID+'?':'Статус заказа № '+pay.order.ID" compact :busy="paying" @close="pay=null">
      <div class="mb-3">{{ pay.supplier || 'Поставщик не указан' }} · <strong>{{ money(pay.cents) }}</strong></div>
      <fieldset v-if="!deleting" class="list-group mb-2 rounded-3" :disabled="paying">
        <legend class="visually-hidden">Статус заказа</legend>
        <label v-for="s in statuses.slice(1)" :key="s.key"
            class="status-choice list-group-item list-group-item-action d-flex align-items-center gap-2"
            :style="{backgroundColor:target===s.key?s.bg:undefined}">
          <i class="bi" :class="'bi-'+s.icon" :style="{color:s.color}" aria-hidden="true"></i>
          <span :class="{'fw-semibold':target===s.key}">{{ s.label }}</span>
          <span class="form-switch ms-auto p-0 d-flex">
            <input v-model="target" type="radio" name="order-status" :value="s.key" class="form-check-input m-0" @change="selectStatus(s.key)">
          </span>
        </label>
      </fieldset>
      <div v-if="deleting" class="mb-2">Заказ и его товары будут удалены из списка.</div>
      <fieldset v-if="!deleting && target==='received'" :disabled="paying" class="mt-3">
        <label class="d-flex align-items-center gap-2 fw-semibold mb-2">
          <input type="checkbox" class="form-check-input m-0" :checked="!!pay.items.length && received.length===pay.items.length"
              :indeterminate="received.length>0 && received.length<pay.items.length"
              @change="received=$event.target.checked ? pay.items.map(m=>m.ID) : []">
          Все товары <span class="ms-auto text-secondary">{{ received.length }} из {{ pay.items.length }}</span>
        </label>
        <div class="list-group overflow-auto" style="max-height:30vh">
          <label v-for="m in pay.items" :key="m.ID" class="list-group-item list-group-item-action d-flex align-items-center gap-2 small">
            <input type="checkbox" class="form-check-input m-0 flex-shrink-0" v-model="received" :value="m.ID">
            <span class="text-break">{{ m.name || 'Без названия' }}<small v-if="m.delivery_date" class="d-block text-secondary">{{ dateText(m.delivery_date) }}</small></span>
            <span class="ms-auto text-nowrap">{{ m.quantity }} {{ m.unit }}</span>
          </label>
        </div>
        <small class="d-block text-secondary mt-2">Выбранные товары с категорией добавятся в МТР один раз. Снятие отметок сохранит оплату и записи МТР.</small>
      </fieldset>
      <p v-else-if="pay.order.is_paid && (deleting || target!=='paid')" class="alert alert-warning p-2 mb-0">Связанный расход будет удалён. <span v-if="pay.receivedCount && !deleting">Отметки получения снимутся, записи МТР сохранятся.</span></p>
      <template v-if="needsPayment">
        <p v-if="target==='received'" class="small mt-2 mb-1 fw-semibold">Вы подтверждаете получение счёта и оплату всего заказа, даже если получена только часть товаров.</p>
        <label v-if="requiresAmount" class="w-100 mb-2">Не все цены указаны. Введите полную сумму оплаты, ₽
          <input type="number" step="0.01" min="0.01" class="form-control form-control-sm mt-1" v-model.number="paidAmount" :disabled="paying">
        </label>
        <div class="small text-secondary">В расходы компании от вашего имени будет добавлена запись «Заказ» на {{ money(paymentCents || null) }}.</div>
      </template>
      <div v-if="payError" role="alert" class="text-danger">{{ payError }}</div>
      <template #footer>
        <button class="btn btn-sm btn-outline-secondary" :disabled="paying" @click="pay=null">Отмена</button>
        <button class="btn btn-sm" :class="deleting?'btn-danger':'btn-primary'" :disabled="paying || !canApply" @click="applyChange">{{ deleting?'Удалить':target==='paid'?'Подтвердить оплату':'Сохранить' }}</button>
      </template>
    </WorkOrderDialog>
    <OrderDetails v-if="preview && !pay" :row="preview" @close="preview=null" @status="action('status',preview)" @edit="actionFromPreview('edit')" @invoice="actionFromPreview('invoice')"/>
    <OrderCreateModal v-if="creating || editing" :key="editing?.ID || 'new'" :order="editing" :agreement-id="Number(route.params.id)" @close="closeDialogs" @saved="created"/>
    <OrderInvoiceModal v-if="invoice" :order="invoice" @close="closeDialogs" @saved="created"/>
  </div>
</template>
<script setup>
import {computed,ref,watch,nextTick,onBeforeUnmount} from 'vue'
import {useRoute,useRouter} from 'vue-router'
import api from '../../api'
import MultiSelect from '../MultiSelect.vue'
import OrderCreateModal from './OrderCreateModal.vue'
import OrderInvoiceModal from './OrderInvoiceModal.vue'
import OrderDetails from './OrderDetails.vue'
import WorkOrderDialog from './Agreement/WorkOrderDialog.vue'
import {summarize,statuses,statusOf,paymentStatus,dateKey,dateText,money,partialHint} from './orderSummary'

const route=useRoute(),router=useRouter()
const orders=ref([]),agreement=ref(null),loading=ref(true),error=ref('')
const creating=ref(false),editing=ref(null),invoice=ref(null),preview=ref(null)
const menu=ref(null),menuRow=ref(null),pay=ref(null),paying=ref(false),payError=ref('')
const search=ref(''),supplier=ref([]),status=ref(''),period=ref(''),start=ref(''),end=ref('')
const ascending=ref(false),page=ref(1),size=50
const rows=computed(()=>orders.value.map(summarize))
const products=computed(()=>route.name==='order-products')
const entries=computed(()=>products.value ? rows.value.flatMap(parent=>
    parent.items.map((product,index)=>({
        ...parent,parent,product,key:parent.order.ID+'-'+index,
        cents:product.cents,partial:false,status:statusOf(parent.order,[product]),
        delivery:dateText(product.delivery_date || parent.order.delivery_date),
        search:[parent.title,parent.supplier,parent.order.recipient,parent.order.comment,product.name,product.category,product.comment].join(' ').toLowerCase()
    }))
) : rows.value)
const suppliers=computed(()=>[
    {ID:'',name:'Все поставщики'},
    ...Array.from(new Set(rows.value.map(r=>r.supplier))).sort((a,b)=>a.localeCompare(b,'ru'))
        .map(name=>({ID:name || '—',name:name || 'Без поставщика'}))
])
const matched=computed(()=>{
    const text=search.value.trim().toLowerCase(),now=new Date()
    const month=dateKey(new Date(now.getFullYear(),now.getMonth()-(period.value==='prev'?1:0),1)).slice(0,7)
    return entries.value.filter(r=>{
        if(!r.search.includes(text) || (supplier.value[0] && (r.supplier || '—')!==supplier.value[0]))return false
        if(period.value==='custom')return (!start.value || r.created>=start.value) && (!end.value || r.created<=end.value)
        return !period.value || r.created.startsWith(month)
    })
})
const stats=computed(()=>statuses.map(s=>{
    const group=matched.value.filter(r=>!s.key || r.status.key===s.key)
    const known=group.filter(r=>r.cents!=null)
    return {...s,count:group.length,cents:known.length?known.reduce((n,r)=>n+r.cents,0):null,
        partial:known.length>0 && group.some(r=>r.partial || r.cents==null)}
}))
const filtered=computed(()=>matched.value.filter(r=>!status.value || status.value===r.status.key)
    .sort((a,b)=>(ascending.value?1:-1)*(Date.parse(a.order.CreatedAt)-Date.parse(b.order.CreatedAt) || a.order.ID-b.order.ID)))
const pages=computed(()=>Math.max(1,Math.ceil(filtered.value.length/size)))
const pageRows=computed(()=>filtered.value.slice((page.value-1)*size,page.value*size))
watch([products,search,supplier,status,period,start,end,ascending],()=>{page.value=1})
watch(pages,n=>page.value=Math.min(page.value,n))
function reset(){
    search.value=status.value=period.value=start.value=end.value=''
    supplier.value=[]
}
async function actionFromPreview(type){
    const row=preview.value
    preview.value=null
    await nextTick()
    if(type==='edit')editing.value=row.order
    else invoice.value=row.order
}
function hideMenu(){menu.value?.hidePopover()}
async function showMenu(row,event){
    const rect=event.currentTarget.getBoundingClientRect()
    menuRow.value=row.parent || row
    await nextTick()
    const el=menu.value
    if(!el)return
    el.showPopover()
    el.style.left=Math.max(6,rect.right-el.offsetWidth)+'px'
    el.style.top=(rect.bottom+el.offsetHeight+6<innerHeight?rect.bottom+3:Math.max(5,rect.top-el.offsetHeight-3))+'px'
}
function scrollClose(e){if(!menu.value?.contains(e.target))hideMenu()}
window.addEventListener('scroll',scrollClose,true)
window.addEventListener('resize',hideMenu)
onBeforeUnmount(()=>{
    window.removeEventListener('scroll',scrollClose,true)
    window.removeEventListener('resize',hideMenu)
})
function action(type,row=menuRow.value){
    hideMenu()
    if(type==='preview')preview.value=row
    if(type==='edit')editing.value=row.order
    if(type==='invoice')invoice.value=row.order
    if(['pay','status','delete'].includes(type)){
        payError.value=''
        deleting.value=type==='delete'
        target.value=type==='pay'?'paid':row.status.key
        received.value=row.items.filter(m=>m.received).map(m=>m.ID)
        paidAmount.value=''
        pay.value=row
    }
}
const target=ref(''), deleting=ref(false), paidAmount=ref('')
const requiresAmount=computed(()=>pay.value?.partial || !pay.value?.cents)
const paymentCents=computed(()=>requiresAmount.value?Math.round(Number(paidAmount.value)*100):pay.value.cents)
const received=ref([])
function selectStatus(key){
    payError.value=''
    if(key==='received' && !received.value.length)received.value=pay.value.items.map(m=>m.ID)
}
const needsPayment=computed(()=>!deleting.value && !pay.value?.order.is_paid &&
    (target.value==='paid' || (target.value==='received' && received.value.length>0)))
const canApply=computed(()=>{
    if(deleting.value)return true
    if(needsPayment.value)return paymentCents.value>0 && paymentCents.value>=(pay.value.cents || 0) &&
        (!requiresAmount.value || paymentCents.value/100===paidAmount.value)
    if(target.value==='received')return pay.value.items.some(m=>!!m.received!==received.value.includes(m.ID))
    return target.value!==paymentStatus(pay.value.order).key
})
async function applyChange(){
    if(paying.value || !canApply.value)return
    const row=pay.value,id=row.order.ID,path='/order/'+id
    const version={updated_at:row.order.UpdatedAt}
    paying.value=true
    try{
        if(deleting.value){
            await api.delete(path,{data:version})
            orders.value=orders.value.filter(o=>o.ID!==id)
        }else if(target.value==='paid'){
            const {data}=await api.post(path+'/pay',{...version,cents:paymentCents.value})
            const order=orders.value.find(o=>o.ID===id)
            if(order)Object.assign(order,{is_paid:true,status:false,UpdatedAt:data.UpdatedAt})
        }else{
            await api.patch(path+'/status',{...version,status:target.value,received_ids:target.value==='received'?received.value:undefined,
                cents:needsPayment.value?paymentCents.value:undefined})
            await load()
        }
        if(preview.value?.order.ID===id)preview.value=rows.value.find(item=>item.order.ID===id) || null
        pay.value=null
    }catch(e){payError.value=[409,422].includes(e.response?.status)?e.response.data:'Не удалось сохранить изменения.'}
    finally{paying.value=false}
}
function closeDialogs(){
    creating.value=false
    preview.value=editing.value=invoice.value=pay.value=null
}
function created(){closeDialogs();load()}
let revision=0
async function load(){
    const request=++revision,path='/agreements/'+route.params.id
    loading.value=true
    error.value=''
    try{
        const [info,list]=await Promise.all([api.get(path),api.get(path+'/orders')])
        if(request!==revision)return
        agreement.value=info.data
        orders.value=list.data || []
    }catch{if(request===revision)error.value='Не удалось загрузить заказы.'}
    finally{if(request===revision)loading.value=false}
}
watch(()=>route.params.id,()=>{
    closeDialogs()
    hideMenu()
    reset()
    orders.value=[]
    agreement.value=null
    load()
},{immediate:true})
watch([()=>route.query.order,loading,rows],([id,busy,list])=>{
    if(!id || busy || error.value)return
    preview.value=list.find(r=>String(r.order.ID)===String(id)) || null
    if(!preview.value)window.alert('Заказ не найден в этом договоре.')
    const query={...route.query}
    delete query.order
    router.replace({query})
},{immediate:true})
watch(()=>route.query.create,value=>{
    if(value!=='1')return
    creating.value=true
    const query={...route.query}
    delete query.create
    router.replace({query})
},{immediate:true})
</script>
<style scoped>
.orders{font:13px/1.45 var(--bs-body-font-family);min-width:0}
h1{font-size:20px;font-weight:600}
small,.small{font-size:12px}
.stats{display:grid;grid-template-columns:repeat(5,1fr);background:#f8f9fa;overflow:hidden}
.stats button{border:0;background:transparent;text-align:left;padding:10px 16px;min-height:68px;transition:background .16s}
.stats button+button{border-left:1px solid #dee2e6}
.stats button:hover,.stats button[aria-pressed=true]{background:#edf4ff}
.stats button[aria-pressed=true]{box-shadow:inset 0 -2px var(--accent)}
.stats strong{font-size:16px;font-weight:600}
.dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--accent);margin-right:7px;vertical-align:1px}
.filters{display:grid;grid-template-columns:2fr 1.15fr minmax(165px,.85fr) minmax(190px,1fr) auto;gap:8px}
.filters>*{min-width:0}
.register{table-layout:fixed;min-width:940px;font-size:13px}
.register th,.register .line td{padding:6px 8px;height:42px}
.register th,.register .btn-link{font:inherit;font-weight:600}
.register th:first-child{width:44px}
.register th:nth-child(3){width:19%}
.register th:nth-child(4),.register th:nth-child(5){width:101px}
.register.product-list{min-width:1110px}
.product-list th:nth-child(3){width:15%}
.product-list th:nth-child(6){width:100px}
.product-list th:nth-child(7){width:125px}
.register th:nth-last-child(3){width:151px}
.register th:nth-last-child(2){width:157px}
.register th:last-child{width:44px}
.line td{transition:background-color .17s}
.status-choice{cursor:pointer;font-size:14px;padding:9px 12px;transition:background-color .16s}
.status-choice input{cursor:pointer;font-size:16px}
.line:hover td{background:#f7faff}
.line .btn-link{min-width:0;overflow-wrap:anywhere}
.clamp{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.badge{font-size:12px;font-weight:500;padding:6px 8px}
.order-menu{position:fixed;inset:auto;margin:0;font-size:13px}
.order-menu button{padding:7px 14px}
.order-menu i{margin-right:8px}
.order-menu button:hover,.more:hover{background:#edf4ff}
@media(max-width:1100px){.filters{grid-template-columns:1fr 1fr minmax(180px,1fr) auto}.filters>div:first-child{grid-column:1/-1}}
@media(max-width:760px){.stats{grid-template-columns:1fr 1fr}.stats button{padding:8px}.filters{display:flex;flex-direction:column}}
</style>
