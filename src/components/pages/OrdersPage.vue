<template>
  <div class="orders pb-3">
    <div v-if="copyMessage" class="copy-feedback" :class="{'text-danger':copyFailed}" role="status" aria-live="polite">{{ copyMessage }}</div>
    <section class="bg-white border rounded-3 p-3">
      <header class="d-flex align-items-center justify-content-between gap-2 flex-wrap mb-3">
        <div v-if="!history">
          <h1 class="mb-1">{{ products ? 'Товары' : 'Заказы' }} <span class="text-secondary">{{ entries.length }}</span></h1>
          <div class="text-secondary" v-if="agreement">Договор № {{ agreement.number || '—' }} · {{ agreement.short_name || agreement.name }}</div>
        </div>
        <h2 v-else class="d-flex align-items-center gap-2 mb-0 history-title"><i class="bi bi-clock-history" aria-hidden="true"></i>История заказов</h2>
        <div class="d-flex ms-auto align-items-center gap-2 flex-wrap justify-content-end">
          <div class="history-tabs" role="group" aria-label="Вид списка">
            <button v-for="mode in ['Заказы','Товары']" :key="mode" type="button" :aria-pressed="mode===view" @click="view=mode">
              {{ mode }} <span v-if="!loading && !error">{{ mode==='Заказы' ? rows.length : productCount }}</span>
            </button>
          </div>
          <button v-if="!history" class="btn btn-primary btn-sm" @click="creating=true"><i class="bi bi-plus-lg me-1"></i>Создать заказ</button>
        </div>
      </header>
      <div v-if="loading" role="status" class="text-center text-secondary py-4"><span class="spinner-border spinner-border-sm"></span> Загружаем заказы…</div>
      <div v-else-if="error" role="alert" class="alert alert-danger mb-0">{{ error }} <button class="btn btn-sm btn-outline-danger" @click="load">Повторить</button></div>
      <div v-else-if="!orders.length" class="text-center py-4">
        <i class="bi bi-cart3 fs-4 text-secondary"></i><p class="my-2">Заказов пока нет</p>
        <button v-if="!history" class="btn btn-outline-primary btn-sm" @click="creating=true">Создать первый заказ</button>
      </div>
      <template v-else>
        <div class="stats rounded-3 mb-3">
          <button v-for="s in stats" :key="s.key" :style="{'--accent':s.color}" :aria-pressed="status===s.key" @click="status=s.key">
            <span class="d-block text-secondary"><i class="dot"></i>{{ products && !s.key ? 'Всего товаров' : s.key==='waiting'?'Ожидают оплаты':s.label }}</span>
            <strong>{{ s.count }}</strong> <span class="ms-2 d-inline-block">{{ money(s.cents) }}
              <i v-if="s.partial" class="bi bi-info-circle text-secondary" :title="partialHint" :aria-label="partialHint"></i>
            </span>
          </button>
        </div>
        <div class="filters mb-2">
          <div class="position-relative">
            <i class="bi bi-search position-absolute top-50 translate-middle-y ms-2 text-secondary"></i>
            <input v-model="search" type="search" class="form-control form-control-sm ps-4" aria-label="Поиск заказов" :placeholder="history ? 'Поиск по товару, заказу или договору' : 'Поиск по заказам, товарам и поставщикам'">
          </div>
          <MultiSelect v-if="history" v-model="recipient" :options="recipients" :multiple="false" searchable plain-selection portal
              label-key="name" search-key="name" placeholder="Все получатели" search-placeholder="Поиск получателя" aria-label="Получатель"/>
          <MultiSelect v-else v-model="supplier" :options="suppliers" :multiple="false" searchable plain-selection portal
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
          <table class="table register table-sm align-middle mb-0" :class="{'product-list':products,'order-list':!history}">
            <thead class="table-light"><tr>
              <th class="text-center">№</th><th>{{ products ? 'Товар' : 'Заказ' }}</th><th v-if="history" :aria-sort="sortAria('recipient')"><button class="btn btn-link p-0 text-body text-decoration-none" @click="sortBy('recipient')">Получатель <i :class="sortIcon('recipient')"></i></button></th><th v-else>Поставщик</th>
              <th :aria-sort="sortAria('created')"><button class="btn btn-link p-0 text-body text-decoration-none" @click="sortBy('created')">Создан <i :class="sortIcon('created')"></i></button></th>
              <th>Доставка</th>
              <template v-if="products">
                <th class="text-end">Кол-во</th>
                <th class="text-end">Цена за ед.</th>
              </template>
              <th class="text-end">Сумма</th><th v-if="history" :aria-sort="sortAria('status')"><button class="btn btn-link p-0 text-body text-decoration-none" @click="sortBy('status')">Статус <i :class="sortIcon('status')"></i></button></th><th v-else>Статус</th><th aria-label="Действия"></th>
            </tr></thead>
            <tbody v-for="(row,i) in pageRows" :key="row.key ?? row.order.ID">
              <tr class="line" :class="{clickable:history}" @click="history && (preview=row.parent || row)">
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
                  <button v-if="row.order.marketplace_number" type="button" class="number-copy small text-secondary"
                          :aria-label="'Скопировать номер заказа '+row.order.marketplace_number"
                          @click.stop="copyNumber(row.order.marketplace_number)">{{ row.order.marketplace_number }}</button>
                </td>
                <td v-if="history"><span class="clamp" :title="row.order.recipient">{{ row.order.recipient || '—' }}</span>
                  <small class="clamp text-secondary" :title="row.order.agreementTitle">{{ row.order.agreementTitle }}</small>
                </td>
                <td v-else><RouterLink v-if="row.supplierRoute" :to="row.supplierRoute" class="clamp" :title="row.supplier">{{ row.supplier }}</RouterLink>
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
                  <small v-if="row.product && hasPart(row.product)" class="d-block text-success mt-1">Получено {{ row.product.received_qty }} из {{ row.product.quantity }} {{ row.product.unit }}</small>
                  <small v-if="!products && row.items.some(hasPart)" class="d-block text-success mt-1">Частично получено</small>
                </td>
                <td v-if="history"><RouterLink :to="{name:'orders',params:{id:row.order.agreement_id},query:{order:row.order.ID}}" @click.stop title="Открыть в договоре" aria-label="Открыть заказ в договоре"><i class="bi bi-box-arrow-up-right"></i></RouterLink></td>
                <td v-else><button class="btn btn-sm border-0 more" :aria-label="'Действия с заказом № '+row.order.ID" :aria-expanded="menuRow===row" @click="showMenu(row,$event)"><i class="bi bi-three-dots-vertical"></i></button></td>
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
        <button v-if="!menuRow.order.is_paid" class="dropdown-item text-primary" :disabled="paying" @click="quickPay(menuRow)"><i class="bi bi-check-circle"></i>Оплачено</button>
        <template v-else-if="!menuRow.order.cancelled && (menuRow.product ? !menuRow.product.received : menuRow.receivedCount < menuRow.items.length)">
          <div class="d-flex align-items-center">
            <button class="dropdown-item text-success" :disabled="paying" @click="menuRow.order.marketplace && !menuRow.product ? action('receipt') : quickReceive(menuRow)"><i class="bi bi-box-seam"></i>Получено</button>
            <button v-if="partialOptions(menuRow).length" class="btn btn-sm text-success border-start rounded-0 px-2" :disabled="paying" :aria-expanded="expandedReceipt" aria-label="Варианты получения" @click="expandReceipt"><i class="bi me-0" :class="expandedReceipt?'bi-chevron-up':'bi-chevron-down'"></i></button>
          </div>
          <Transition name="receipt">
            <button v-if="expandedReceipt && partialOptions(menuRow).length" class="dropdown-item text-success ps-4" :disabled="paying" @click="openBatch(menuRow)"><i class="bi bi-box"></i>Частично получено</button>
          </Transition>
        </template>
        <div v-if="quickError" role="alert" class="small text-danger text-wrap px-3 py-1" style="max-width:16rem">{{ quickError }}</div>
        <button class="dropdown-item" @click="action('status')"><i class="bi bi-arrow-repeat"></i>Изменить статус</button>
        <button class="dropdown-item" @click="action('invoice')"><i class="bi bi-receipt"></i>{{ menuRow.order.status?'Добавить':'Изменить' }} счёт</button>
        <button class="dropdown-item" @click="action('edit')"><i class="bi bi-pencil"></i>Редактировать</button>
        <button v-if="!menuRow.order.cancelled" class="dropdown-item text-danger" @click="action('cancel')"><i class="bi bi-x-circle"></i>Отменить заказ</button>
      </template>
        <button class="dropdown-item text-danger border-top" @click="action('delete')"><i class="bi bi-trash"></i>Удалить заказ</button>
    </div>
    <WorkOrderDialog v-if="batchRow" title="Частично получено" compact :busy="paying" @close="batchRow=null">
      <form id="receipt-batch" @submit.prevent="receiveBatch">
        <div class="small text-secondary mb-2">Заказ № {{ batchRow.order.ID }} · {{ batchRow.supplier }}</div>
        <label v-if="!batchRow.product" class="form-label w-100">Товар
          <select class="form-select mt-1" v-model="batchItem" :disabled="paying" @change="batchQty=null;batchError=''">
            <option v-for="item in partialOptions(batchRow)" :key="item.ID" :value="item">{{ item.name }} · осталось {{ remaining(item) }} {{ item.unit }}</option>
          </select>
        </label>
        <div v-else class="fw-semibold text-break">{{ batchItem.name }}</div>
        <div class="bg-light rounded p-2 my-2">Получено {{ batchItem.received_qty || 0 }} из {{ batchItem.quantity }} {{ batchItem.unit }}</div>
        <label class="form-label w-100">В этой поставке, {{ batchItem.unit || 'шт' }}
          <input class="form-control mt-1" type="number" min="1" :max="remaining(batchItem)-1" required step="1" v-model.number="batchQty" :disabled="paying">
        </label>
        <div class="small text-secondary">Останется в пути — {{ remaining(batchItem)-(validBatch ? batchQty : 0) }} {{ batchItem.unit }}</div>
        <div v-if="batchError" role="alert" class="text-danger mt-2">{{ batchError }}</div>
      </form>
      <template #footer>
        <button class="btn btn-sm btn-outline-secondary" :disabled="paying" @click="batchRow=null">Отмена</button>
        <button form="receipt-batch" class="btn btn-sm btn-success" :disabled="paying || !validBatch">Принять</button>
      </template>
    </WorkOrderDialog>
    <WorkOrderDialog v-if="pay" :title="receiptOnly?'Получение заказа № '+pay.order.ID:deleting?'Удалить заказ № '+pay.order.ID+'?':'Статус заказа № '+pay.order.ID" compact :busy="paying" @close="pay=null">
      <div class="mb-3">{{ pay.supplier || 'Поставщик не указан' }} · <strong>{{ money(pay.cents) }}</strong></div>
      <fieldset v-if="!deleting && !receiptOnly" class="list-group mb-2 rounded-3" :disabled="paying">
        <legend class="visually-hidden">Статус заказа</legend>
        <label v-for="s in statusChoices" :key="s.key"
            class="status-choice list-group-item list-group-item-action d-flex align-items-center gap-2"
            :style="{backgroundColor:target===s.key?s.bg:undefined}">
          <i class="bi" :class="'bi-'+s.icon" :style="{color:s.color}" aria-hidden="true"></i>
          <span :class="{'fw-semibold':target===s.key}">{{ s.label }}<small v-if="s.automatic" class="ms-2 text-secondary">Автоматически</small></span>
          <span class="form-switch ms-auto p-0 d-flex">
            <input v-model="target" type="radio" :disabled="s.automatic" name="order-status" :value="s.key" class="form-check-input m-0" @change="selectStatus(s.key)">
          </span>
        </label>
      </fieldset>
      <div v-if="deleting" class="mb-2">Заказ и его товары будут удалены из списка.</div>
      <fieldset v-if="!deleting && target==='received'" :disabled="paying" class="mt-3">
        <label class="d-flex align-items-center gap-2 fw-semibold mb-2">
          <input type="checkbox" class="form-check-input m-0" :checked="!!receiptItems.length && received.length===receiptItems.length"
              :indeterminate="received.length>0 && received.length<receiptItems.length"
              @change="received=$event.target.checked ? receiptItems.map(m=>m.ID) : []">
          Все товары <span class="ms-auto text-secondary">{{ received.length }} из {{ receiptItems.length }}</span>
        </label>
        <p v-if="pay.order.marketplace" class="small text-secondary mb-2">Отметьте товары и укажите количество в этой поставке.</p>
        <div class="list-group overflow-auto" style="max-height:30vh">
          <div v-for="m in receiptItems" :key="m.ID" class="list-group-item list-group-item-action d-flex align-items-center gap-2 small">
            <label class="d-flex align-items-center gap-2 flex-grow-1">
              <input type="checkbox" class="form-check-input m-0 flex-shrink-0" v-model="received" :value="m.ID">
              <span class="text-break">{{ m.name || 'Без названия' }}<small v-if="m.delivery_date" class="d-block text-secondary">{{ dateText(m.delivery_date) }}</small>
                <small v-if="hasPart(m)" class="d-block text-success">Получено {{ m.received_qty }} из {{ m.quantity }} {{ m.unit }}</small>
              </span>
            </label>
            <template v-if="pay.order.marketplace && !m.received && remaining(m)>1 && Number.isSafeInteger(remaining(m))">
              <input type="number" min="1" :max="remaining(m)" step="1" class="form-control form-control-sm text-end" style="width:5.5rem" :aria-label="'Количество в поставке: '+m.name" v-model.number="quantities[m.ID]" :disabled="!received.includes(m.ID)" :class="{'is-invalid':received.includes(m.ID) && !validQuantity(m)}">
              <span class="text-nowrap">из {{ remaining(m) }} {{ m.unit }}</span>
            </template>
            <span v-else class="text-nowrap">{{ hasPart(m) ? remaining(m) : m.quantity }} {{ m.unit }}</span>
          </div>
        </div>
        <small class="d-block text-secondary mt-2">В МТР попадут только товары с привязкой к разделу. <span v-if="!receiptOnly">При снятии отметок оплата сохранится.</span></small>
      </fieldset>
      <p v-else-if="pay.order.is_paid && (deleting || !['paid','due'].includes(target))" class="alert alert-warning p-2 mb-0">Все расходы по заказу будут удалены.</p>
      <p v-if="!deleting && target==='cancelled' && !pay.order.cancelled" class="small mt-2 mb-0">Заказ останется в истории со статусом «Отменён». Вернуть его можно через «Изменить статус».</p>
      <div v-if="resetReceipt" class="alert alert-info p-2 mb-0">
        Отметки получения снимутся со всех товаров. Оплата и расходы сохранятся.
        <span v-if="statusOf(pay.order,pay.items.map(item=>({...item,received:false})),today).key==='due'">Срок доставки наступил, поэтому заказ перейдёт в «Ожидает получения».</span>
      </div>
      <template v-if="needsPayment">
        <p v-if="target==='received'" class="small mt-2 mb-1 fw-semibold">Вы подтверждаете получение счёта и оплату всего заказа, даже если получена только часть товаров.</p>
        <label v-if="requiresAmount" class="w-100 mb-2">Не все цены указаны. Введите полную сумму оплаты, ₽
          <input type="number" step="0.01" min="0.01" class="form-control form-control-sm mt-1" v-model.number="paidAmount" :disabled="paying">
        </label>
        <div class="small text-secondary">В расходы компании от вашего имени запишется {{ money(paymentCents || null) }}. По каждой категории создаётся отдельная запись со ссылкой на заказ.</div>
      </template>
      <div v-if="removedItems.length" class="alert alert-warning mt-2 mb-0 p-2" role="alert">
        <strong>Получение будет отменено</strong>
        <div v-if="stockRemovals.length">Из МТР будут удалены записи по следующим товарам</div>
        <ul class="small overflow-auto mb-2" style="max-height:18vh">
          <li v-for="m in stockRemovals" :key="m.ID">{{ m.name }} · {{ m.quantity }} {{ m.unit }}</li>
        </ul>
        <label class="d-flex gap-2">
          <input type="checkbox" class="form-check-input flex-shrink-0" v-model="confirmed" :disabled="paying">
          {{ stockRemovals.length ? 'Подтверждаю удаление записей из МТР' : 'Подтверждаю отмену получения' }}
        </label>
      </div>
      <div v-if="payError" role="alert" class="text-danger">{{ payError }}</div>
      <template #footer>
        <button class="btn btn-sm btn-outline-secondary" :disabled="paying" @click="pay=null">Отмена</button>
        <button class="btn btn-sm" :class="deleting || target==='cancelled'?'btn-danger':'btn-primary'" :disabled="paying || !canApply" @click="applyChange">{{ deleting?'Удалить':target==='cancelled'?'Отменить заказ':target==='paid' && needsPayment?'Подтвердить оплату':'Сохранить' }}</button>
      </template>
    </WorkOrderDialog>
    <OrderDetails :readonly="!!history" v-if="preview && !pay" :row="preview" @close="preview=null" @status="action('status',preview)" @edit="actionFromPreview('edit')" @invoice="actionFromPreview('invoice')"/>
    <OrderCreateModal v-if="creating || editing" :key="editing?.ID || 'new'" :order="editing" :agreement-id="Number(route.params.id)" @close="closeDialogs" @saved="created"/>
    <OrderInvoiceModal v-if="invoice" :order="invoice" @close="closeDialogs" @saved="created"/>
  </div>
</template>
<script setup>
import {computed,ref,watch,nextTick,onBeforeUnmount} from 'vue'
import {useRoute,useRouter} from 'vue-router'
import api from '../../api'
import {copyPlainText} from '../../utils/copyPlainText'
import MultiSelect from '../MultiSelect.vue'
import OrderCreateModal from './OrderCreateModal.vue'
import OrderInvoiceModal from './OrderInvoiceModal.vue'
import OrderDetails from './OrderDetails.vue'
import WorkOrderDialog from './Agreement/WorkOrderDialog.vue'
import {useOrderDate} from './useOrderDate'
import {summarize,statuses,statusOf,paymentStatus,dateKey,dateText,money,partialHint} from './orderSummary'

const props=defineProps({history:Object})
const historyView=ref('Заказы'),recipient=ref([]),sortKey=ref('created')
const route=useRoute(),router=useRouter()
const view=computed({
    get:()=>props.history ? historyView.value : (route.query.view==='products' ? 'Товары' : 'Заказы'),
    set(mode){
        if(props.history){historyView.value=mode;return}
        hideMenu()
        router.replace({query:{...route.query,view:mode==='Товары'?'products':undefined}})
    }
})
const orders=ref([]),agreement=ref(null),loading=ref(true),error=ref('')
const creating=ref(false),editing=ref(null),invoice=ref(null),preview=ref(null)
const menu=ref(null),menuRow=ref(null),pay=ref(null),paying=ref(false),payError=ref('')
const search=ref(''),supplier=ref([]),status=ref(''),period=ref(''),start=ref(''),end=ref('')
const ascending=ref(false),page=ref(1),size=50
const today=useOrderDate()
const rows=computed(()=>orders.value.map(order=>summarize(order,today.value)))
const productCount=computed(()=>rows.value.reduce((sum,row)=>sum+row.items.length,0))
const statusChoices=computed(()=>statuses
    .filter(s=>s.key && (!s.automatic || pay.value?.status.key===s.key))
    .sort((a,b)=>Number(b.key==='cancelled')-Number(a.key==='cancelled')))
watch(today,()=>{
    if(preview.value)preview.value=rows.value.find(row=>row.order.ID===preview.value.order.ID) || null
})
const products=computed(()=>view.value==='Товары')
const recipients=computed(()=>[{ID:'',name:'Все получатели'},...Array.from(new Set(orders.value.map(o=>o.recipient || '—')))
    .sort((a,b)=>a.localeCompare(b,'ru')).map(name=>({ID:name,name:name==='—'?'Не указан':name}))])
function sortBy(key){
    ascending.value=sortKey.value===key ? !ascending.value : key!=='created'
    sortKey.value=key
}
const sortAria=key=>sortKey.value!==key?'none':ascending.value?'ascending':'descending'
const sortIcon=key=>sortKey.value!==key?'bi bi-arrow-down-up text-secondary small':ascending.value?'bi bi-arrow-up':'bi bi-arrow-down'
function compareRows(a,b){
    const date=Date.parse(a.order.CreatedAt)-Date.parse(b.order.CreatedAt) || a.order.ID-b.order.ID
    const direction=ascending.value?1:-1
    if(sortKey.value==='created')return direction*date
    const diff=sortKey.value==='recipient' ? (a.order.recipient || '').localeCompare(b.order.recipient || '','ru')
        : statuses.indexOf(a.status)-statuses.indexOf(b.status)
    return direction*diff || -date
}
const entries=computed(()=>products.value ? rows.value.flatMap(parent=>
    parent.items.map((product,index)=>({
        ...parent,parent,product,key:parent.order.ID+'-'+index,
        cents:product.cents,partial:false,status:statusOf(parent.order,[product],today.value),
        delivery:dateText(product.delivery_date || parent.order.delivery_date),
        search:[parent.title,parent.order.marketplace_number,parent.supplier,parent.order.recipient,parent.order.comment,product.name,product.category,product.comment].join(' ').toLowerCase()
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
        if(recipient.value[0] && (r.order.recipient || '—')!==recipient.value[0])return false
        if(!r.search.includes(text) && !(r.order.agreementTitle || '').toLowerCase().includes(text) || (supplier.value[0] && (r.supplier || '—')!==supplier.value[0]))return false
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
    .sort(compareRows))
const pages=computed(()=>Math.max(1,Math.ceil(filtered.value.length/size)))
const pageRows=computed(()=>filtered.value.slice((page.value-1)*size,page.value*size))
watch([products,recipient,sortKey,search,supplier,status,period,start,end,ascending],()=>{page.value=1})
watch(pages,n=>page.value=Math.min(page.value,n))
function reset(){
    search.value=status.value=period.value=start.value=end.value=''
    recipient.value=[]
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
    expandedReceipt.value=false
    menuRow.value=row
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
const copyMessage=ref(''),copyFailed=ref(false)
let copyTimer
async function copyNumber(value){
    try{
        await copyPlainText(value)
        copyFailed.value=false
        copyMessage.value='Скопировано: '+value
    }catch{
        copyFailed.value=true
        copyMessage.value='Не удалось скопировать. Выделите номер и скопируйте вручную.'
    }
    clearTimeout(copyTimer)
    copyTimer=setTimeout(()=>{copyMessage.value=''},3000)
}
onBeforeUnmount(()=>{
    clearTimeout(copyTimer)
    window.removeEventListener('scroll',scrollClose,true)
    window.removeEventListener('resize',hideMenu)
})
function action(type,row=menuRow.value?.parent || menuRow.value){
    hideMenu()
    if(type==='edit')editing.value=row.order
    if(type==='invoice')invoice.value=row.order
    if(['receipt','status','cancel','delete'].includes(type)){
        receiptOnly.value=type==='receipt'
        quantities.value=Object.fromEntries(row.items.map(m=>[m.ID,remaining(m)]))
        payError.value=''
        deleting.value=type==='delete'
        target.value=type==='cancel'?'cancelled':row.status.key
        received.value=row.items.filter(m=>m.received).map(m=>m.ID)
        if(receiptOnly.value){
            target.value='received'
            received.value=[]
        }
        paidAmount.value=''
        pay.value=row
    }
}
const target=ref(''), deleting=ref(false), paidAmount=ref('')
const requiresAmount=computed(()=>pay.value?.partial || !pay.value?.cents)
const paymentCents=computed(()=>requiresAmount.value?Math.round(Number(paidAmount.value)*100):pay.value.cents)
const received=ref([])
const receiptOnly=ref(false),quantities=ref({})
const receiptItems=computed(()=>receiptOnly.value ? pay.value.items.filter(m=>!m.received) : pay.value.items)
const incomingItems=computed(()=>receiptItems.value.filter(m=>!m.received && received.value.includes(m.ID)))
const incomingAmounts=computed(()=>Object.fromEntries(incomingItems.value.map(m=>[m.ID,quantities.value[m.ID]])))
function validQuantity(m){
    const n=quantities.value[m.ID]
    return n>0 && n<=remaining(m) && (n===remaining(m) || Number.isSafeInteger(n))
}
function selectStatus(key){
    payError.value=''
    if(key==='received' && !received.value.length)received.value=pay.value.items.map(m=>m.ID)
}
const needsPayment=computed(()=>!deleting.value && !pay.value?.order.is_paid &&
    (target.value==='paid' || (target.value==='received' && received.value.length>0)))
const resetReceipt=computed(()=>!deleting.value && target.value==='paid' && pay.value?.order.is_paid && pay.value.items.some(m=>m.received || hasPart(m)))
const confirmed=ref(false)
watch([pay,target,deleting,received],()=>{confirmed.value=false})
const removedItems=computed(()=>{
    if(receiptOnly.value)return []
    if(!pay.value || (!deleting.value && (target.value==='due' || (target.value==='paid' && !resetReceipt.value))))return []
    return pay.value.items.filter(m=>(m.received || m.mtr_posted || hasPart(m)) &&
        (deleting.value || target.value!=='received' || (!hasPart(m) && !received.value.includes(m.ID))))
})
const stockRemovals=computed(()=>removedItems.value.filter(m=>m.mtr_posted))
const canApply=computed(()=>{
    if(!deleting.value && target.value==='received' && pay.value?.order.marketplace){
        if(!incomingItems.value.every(validQuantity))return false
        if(receiptOnly.value)return incomingItems.value.length>0
    }
    if(removedItems.value.length && !confirmed.value)return false
    if(deleting.value || resetReceipt.value)return true
    if(target.value==='due')return false
    if(target.value==='cancelled')return !pay.value.order.cancelled
    if(pay.value.order.cancelled && ['missing','waiting'].includes(target.value))return true
    if(needsPayment.value)return paymentCents.value>0 && paymentCents.value>=(pay.value.cents || 0) &&
        (!requiresAmount.value || paymentCents.value/100===paidAmount.value)
    if(target.value==='received')return pay.value.items.some(m=>!!m.received!==received.value.includes(m.ID))
    return target.value!==paymentStatus(pay.value.order).key
})
async function markPaid(row,cents){
    const {ID,UpdatedAt}=row.order
    const {data}=await api.post('/order/'+ID+'/pay',{updated_at:UpdatedAt,cents})
    const order=orders.value.find(o=>o.ID===ID)
    if(order)Object.assign(order,{is_paid:true,status:false,cancelled:false,UpdatedAt:data.UpdatedAt})
}
async function quickPay(row){
    if(paying.value || row.order.is_paid)return
    const orderRow=row.parent || row
    if(orderRow.partial || !(orderRow.cents>0)){
        quickError.value='Укажите сумму оплаты через «Изменить статус».'
        return
    }
    paying.value=true
    try{
        await markPaid(orderRow,orderRow.cents)
        if(menuRow.value===row)hideMenu()
    }catch(e){
        if(menuRow.value===row)quickError.value=[409,422].includes(e.response?.status)?e.response.data:'Не удалось отметить заказ оплаченным.'
    }finally{paying.value=false}
}
const expandedReceipt=ref(false),batchRow=ref(null),batchItem=ref(null),batchQty=ref(null),batchError=ref('')
const hasPart=item=>!item.received && item.received_qty>0
const remaining=item=>item.quantity-(item.received_qty || 0)
function partialOptions(row){
    if(!row.order.marketplace || !row.product)return []
    return (row.product?[row.product]:row.items).filter(m=>!m.received && Number.isSafeInteger(remaining(m)) && remaining(m)>1)
}
async function expandReceipt(){
    expandedReceipt.value=!expandedReceipt.value
    await nextTick()
    const el=menu.value
    if(el)el.style.top=Math.max(5,Math.min(el.getBoundingClientRect().top,innerHeight-el.offsetHeight-6))+'px'
}
function openBatch(row){
    batchItem.value=partialOptions(row)[0]
    batchQty.value=null
    batchError.value=''
    batchRow.value=row
    hideMenu()
}
const validBatch=computed(()=>Number.isSafeInteger(batchQty.value) && batchQty.value>0 && batchQty.value<remaining(batchItem.value))
async function receiveBatch(){
    if(paying.value || !validBatch.value)return
    const order=batchRow.value.order
    paying.value=true
    try{
        await api.patch('/order/'+order.ID+'/status',{status:'partial',updated_at:order.UpdatedAt,item_id:batchItem.value.ID,quantity:batchQty.value})
        batchRow.value=null
        await load()
    }catch(e){
        batchError.value=[409,422].includes(e.response?.status)?e.response.data:'Не удалось сохранить получение.'
    }finally{paying.value=false}
}
async function quickReceive(row){
    if(paying.value || !row.order.is_paid || row.order.cancelled)return
    const items=row.product
        ? row.items.filter(item=>item.received || item.ID===row.product.ID)
        : row.items
    if(!items.some(item=>!item.received))return
    paying.value=true
    try{
        await api.patch('/order/'+row.order.ID+'/status',{
            updated_at:row.order.UpdatedAt,
            status:'received',
            keep_partial:true,
            received_ids:items.map(item=>item.ID)
        })
        if(menuRow.value===row)hideMenu()
        await load()
    }catch(e){
        if(menuRow.value===row)quickError.value=[409,422].includes(e.response?.status)?e.response.data:'Не удалось отметить получение заказа.'
    }finally{paying.value=false}
}
const quickError=ref('')
watch(menuRow,()=>{quickError.value=''})
async function applyChange(){
    if(paying.value || !canApply.value)return
    const row=pay.value,id=row.order.ID,path='/order/'+id
    const version={updated_at:row.order.UpdatedAt}
    if(stockRemovals.value.length)version.remove_mtr_ids=stockRemovals.value.map(m=>m.ID)
    paying.value=true
    try{
        if(deleting.value){
            await api.delete(path,{data:version})
            orders.value=orders.value.filter(o=>o.ID!==id)
        }else if(receiptOnly.value){
            await api.patch(path+'/status',{...version,status:'batch',amounts:incomingAmounts.value})
            await load()
        }else if(resetReceipt.value){
            await api.patch(path+'/status',{...version,status:'received',received_ids:[]})
            await load()
        }else if(target.value==='paid'){
            await markPaid(row,paymentCents.value)
        }else{
            const amounts=target.value==='received' && row.order.marketplace ? incomingAmounts.value : undefined
            await api.patch(path+'/status',{...version,status:target.value,keep_partial:true,amounts,
                received_ids:target.value==='received'?received.value.filter(id=>!amounts || !(id in amounts)):undefined,
                cents:needsPayment.value?paymentCents.value:undefined})
            await load()
        }
        if(preview.value?.order.ID===id)preview.value=rows.value.find(item=>item.order.ID===id) || null
        pay.value=null
    }catch(e){payError.value=[409,422].includes(e.response?.status)?e.response.data:'Не удалось сохранить изменения.'}
    finally{paying.value=false}
}
function closeDialogs(){
    batchRow.value=null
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
if(props.history)watch(()=>props.history,company=>{
    orders.value=(company.orders || []).map(o=>({
        ID:o.ID,CreatedAt:o.CreatedAt,agreement_id:o.AgreementID,agreementTitle:o.Agreement,
        marketplace_number:o.MarketplaceNumber,
        supplier_name:company.Name,recipient:o.Recipient,delivery_date:o.DeliveryDate,comment:o.Comment || o.Message,
        is_paid:o.IsPaid,cancelled:o.Cancelled,status:o.Status,manual:o.Manual,attachment_id:o.AttachmentID,
        materials:(o.Items || []).map(m=>({ID:m.ID,item_name:m.Name,quantity:m.Quantity,unit:m.Unit,
            price_order:m.Price,category:m.Category,delivery_date:m.DeliveryDate,received:m.Received,
            comment:m.Comment,product_url:m.URL}))
    }))
    loading.value=false
},{immediate:true})
else watch(()=>route.params.id,()=>{
    closeDialogs()
    hideMenu()
    reset()
    orders.value=[]
    agreement.value=null
    load()
},{immediate:true})
watch([()=>route.query.order,loading,rows],([id,busy,list])=>{
    if(props.history || !id || busy || error.value)return
    preview.value=list.find(r=>String(r.order.ID)===String(id)) || null
    if(!preview.value)window.alert('Заказ не найден в этом договоре.')
    const query={...route.query}
    delete query.order
    router.replace({query})
},{immediate:true})
watch(()=>route.query.create,value=>{
    if(props.history || value!=='1')return
    creating.value=true
    const query={...route.query}
    delete query.create
    router.replace({query})
},{immediate:true})
</script>
<style scoped>
.number-copy{display:block;width:fit-content;max-width:100%;padding:0;border:0;background:transparent;text-align:left;overflow-wrap:anywhere;user-select:text;cursor:pointer}
.number-copy:hover,.number-copy:focus-visible{text-decoration:underline}
.copy-feedback{position:fixed;right:20px;bottom:20px;z-index:1090;padding:12px 16px;max-width:calc(100vw - 40px);border:1px solid #dfe5ed;border-radius:10px;background:#fff;color:#218259;box-shadow:0 4px 20px #26344518;font-size:13px;overflow-wrap:anywhere}
.history-title{font-size:18px;font-weight:650}
.history-title i{display:grid;place-items:center;background:var(--bs-primary-bg-subtle);color:var(--bs-primary);width:36px;height:36px;border-radius:10px;font-size:19px}
.history-tabs{display:flex;gap:4px;margin-left:auto;padding:3px;min-width:0;overflow-x:auto;white-space:nowrap;background:#f3f5f8;border-radius:8px}
.history-tabs button{border:1px solid transparent;border-radius:6px;background:transparent;color:#000;font-size:12px;padding:5px 10px}
.history-tabs span{display:inline-grid;place-items:center;min-width:1.7em;padding:1px 4px;border-radius:1em;background:#e1e6ed;color:#263445;font-size:11px;font-weight:600;font-variant-numeric:tabular-nums}
.history-tabs button[aria-pressed=true] span{background:var(--bs-primary);color:white}
.history-tabs button[aria-pressed=true]{background:#fff;border-color:#dfe5ee;box-shadow:0 1px 3px #2634450a}
.history-tabs button:hover{background:#fff}
.history-tabs button:focus-visible{outline:2px solid var(--bs-primary);outline-offset:1px}
.orders{font:13px/1.45 var(--bs-body-font-family);min-width:0}
h1{font-size:20px;font-weight:600}
small,.small{font-size:12px}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));background:#f8f9fa;overflow:hidden}
.stats button{overflow-wrap:anywhere;border:0;background:transparent;text-align:left;padding:10px 16px;min-height:68px;transition:background .16s}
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
.register.order-list th:nth-child(3){width:9.5%}
.register th:nth-child(4),.register th:nth-child(5){width:101px}
.register.product-list{min-width:1110px}
.product-list th:nth-child(3){width:15%}
.order-list.product-list th:nth-child(3){width:7.5%}
.product-list th:nth-child(6){width:100px}
.product-list th:nth-child(7){width:125px}
.register th:nth-last-child(3){width:151px}
.register th:nth-last-child(2){width:184px}
.register th:last-child{width:44px}
.line.clickable{cursor:pointer}
.line td{transition:background-color .17s}
.status-choice{cursor:pointer;font-size:14px;padding:9px 12px;transition:background-color .16s}
.status-choice input{cursor:pointer;font-size:16px}
.line:hover td{background:#f7faff}
.line .btn-link{min-width:0;overflow-wrap:anywhere}
.clamp{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.badge{font-size:12px;font-weight:500;padding:6px 8px}
.order-menu{position:fixed;inset:auto;margin:0;font-size:13px}
.receipt-enter-active,.receipt-leave-active{transition:opacity .15s,transform .15s}
.receipt-enter-from,.receipt-leave-to{opacity:0;transform:translateY(-5px)}
.order-menu button{padding:7px 14px}
.order-menu i{margin-right:8px}
.order-menu button:hover,.more:hover{background:#edf4ff}
@media(max-width:1100px){.filters{grid-template-columns:1fr 1fr minmax(180px,1fr) auto}.filters>div:first-child{grid-column:1/-1}}
@media(max-width:760px){.stats{grid-template-columns:1fr 1fr}.stats button{padding:8px}.filters{display:flex;flex-direction:column}}
</style>
