<template>
    <WorkOrderDialog wide :title="'Заказ № '+order.ID" icon="bi-cart3"
        :subtitle="'Создан '+dateText(row.created)+' · '+(order.manual?'Вручную':'Из сметы')" @close="emit('close')">
        <div class="detail">
            <div v-if="readonly" class="mb-2"><span class="text-secondary">Договор </span>{{ order.agreementTitle }}</div>
            <div class="summary rounded-3 mb-3">
                <div><small>Поставщик</small>
                    <RouterLink v-if="row.supplierRoute" :to="row.supplierRoute" class="fw-semibold">{{ row.supplier }}</RouterLink>
                    <strong v-else>{{ row.supplier || '—' }}</strong>
                    <a v-if="order.manager_card?.email" class="d-block" :href="'mailto:'+order.manager_card.email">{{ order.manager_card.email }}</a>
                </div>
                <div><small>Получатель</small><strong>{{ order.recipient || '—' }}</strong></div>
                <div><small>Доставка</small><strong>{{ row.delivery }}</strong></div>
                <div><small>Статус</small>
                  <span v-if="readonly" class="badge" :style="{background:row.status.bg,color:row.status.color}"><i class="bi me-1" :class="'bi-'+row.status.icon"></i>{{ row.status.label }}</span>
                  <button v-else type="button" class="badge status-button border-0" :style="{background:row.status.bg,color:row.status.color}"
                      aria-haspopup="dialog" :aria-label="'Изменить статус заказа. Сейчас — '+row.status.label"
                      title="Изменить статус" @click="emit('status')">
                    <i class="bi me-1" :class="'bi-'+row.status.icon"></i>{{ row.status.label }}
                    <i class="bi bi-pencil ms-2" aria-hidden="true"></i>
                  </button>
                </div>
            </div>
            <h3 class="d-flex align-items-center gap-2 fs-6 mb-2">
                <i class="bi bi-box-seam text-primary"></i>Товары
                <span class="badge rounded-pill bg-primary-subtle text-primary">{{ row.items.length }}</span>
            </h3>
            <div v-if="row.items.length" class="table-responsive border rounded-3">
                <table class="table table-sm align-middle mb-0">
                    <thead class="table-light"><tr>
                        <th>№</th><th class="text-start">Наименование товара</th>
                        <th v-if="has('category')">Категория</th><th v-if="has('delivery_date')">Доставка</th><th v-if="has('quantity')">Кол-во</th><th v-if="has('unit')">Ед.</th>
                        <th v-if="priced" class="text-end">Цена</th><th v-if="priced" class="text-end">Сумма</th>
                        <th v-if="links">Ссылка</th>
                    </tr></thead>
                    <tbody><tr v-for="(m,i) in row.items" :key="m.ID">
                        <td>{{ i+1 }}</td><td class="text-start w-100">{{ m.name || '—' }}
                          <span v-if="m.received" class="badge bg-success-subtle text-success ms-1">Получено</span>
                          <span v-else-if="m.received_qty>0" class="badge bg-success-subtle text-success ms-1">Получено {{ m.received_qty }} из {{ m.quantity }} {{ m.unit }}</span>
                          <small v-if="m.comment" class="d-block text-secondary">{{ m.comment }}</small></td>
                        <td v-if="has('category')">{{ m.expense_category_name || m.category || '—' }}</td>
                        <td v-if="has('delivery_date')">{{ dateText(m.delivery_date) }}</td>
                        <td v-if="has('quantity')">{{ m.quantity ?? '—' }}</td>
                        <td v-if="has('unit')">{{ m.unit || '—' }}</td>
                        <td v-if="priced" class="text-end">{{ m.price_order>0 ? money(Math.round(m.price_order*100)) : '—' }}</td>
                        <td v-if="priced" class="text-end">{{ money(m.cents) }}</td>
                        <td v-if="links"><a v-if="validUrl(m)" :href="m.product_url" target="_blank" rel="noopener noreferrer" aria-label="Открыть товар"><i class="bi bi-box-arrow-up-right"></i></a><span v-else>—</span></td>
                    </tr></tbody>
                        </table>
            </div>
            <div v-else class="text-secondary bg-light text-center rounded-3 p-3">Товаров пока нет</div>
            <div v-if="order.comment" class="mt-3 comment"><small>Комментарий к заказу</small>{{ order.comment }}</div>
            <button v-if="order.attachment_id" class="btn btn-sm btn-light border text-primary mt-3 text-break" @click="downloadAttachment({ID:order.attachment_id,file_name:fileName})">
                <i class="bi bi-paperclip"></i> {{ fileName || 'Скачать счёт' }}
            </button>
        </div>
        <template #footer>
            <div class="me-auto total">
                Итого <strong class="ms-2 fs-6">{{ money(row.cents) }}</strong>
                <small v-if="row.partial" class="d-block text-secondary">{{ partialHint }}</small>
                <small v-else-if="!priced && row.items.length" class="ms-1 text-secondary">Цены не указаны</small>
            </div>
            <button v-if="!readonly" class="btn btn-sm btn-outline-secondary" @click="emit('edit')"><i class="bi bi-pencil me-1"></i>Редактировать</button>
            <button v-if="!readonly" class="btn btn-sm btn-outline-primary" @click="emit('invoice')"><i class="bi bi-receipt me-1"></i>{{ order.status?'Добавить':'Изменить' }} счёт</button>
            <button class="btn btn-sm btn-primary" @click="emit('close')">Закрыть</button>
        </template>
    </WorkOrderDialog>
</template>
<script setup>
import WorkOrderDialog from './Agreement/WorkOrderDialog.vue'
import {computed,ref,watch} from 'vue'
import {money,dateText,partialHint} from './orderSummary'
import {downloadAttachment} from '../../utils/downloadAttachment'
import api from '../../api'
const props=defineProps({row:Object,readonly:Boolean})
const emit=defineEmits(['edit','invoice','status','close'])
const order=computed(()=>props.row.order)
const has=key=>props.row.items.some(m=>m[key]!=null && m[key]!=='')
const validUrl=m=>/^https?:\/\//i.test(m.product_url)
const links=computed(()=>props.row.items.some(validUrl))
const priced=computed(()=>props.row.items.some(m=>m.price_order>0))
const fileName=ref('')
watch(()=>order.value.attachment_id,async id=>{
    fileName.value=''
    if(!id)return
    try {
        const {data}=await api.get('/agreements/orders/'+order.value.ID+'/detail')
        if(order.value.attachment_id===id)fileName.value=data.invoice_name || ''
    } catch { /* Скачивание по ID доступно и без имени файла. */ }
},{immediate:true})
</script>
<style scoped>
.detail,.total{font-size:13px;overflow-wrap:anywhere}
.summary{display:grid;grid-template-columns:1.25fr 1.25fr 1fr auto;gap:12px;padding:14px 16px;background:#f4f7fb}
.summary>div+div{padding-left:16px;border-left:1px solid #dee5ee}
.detail small{display:block;color:var(--bs-secondary-color);font-size:12px;margin-bottom:3px}
strong,h3{font-weight:600}
.badge{font-size:12px;font-weight:500;padding:6px 9px}
.status-button{transition:box-shadow .16s}
.status-button:hover,.status-button:focus-visible{box-shadow:inset 0 0 0 1px currentColor}
.comment{white-space:pre-line}
table{text-align:center;min-width:650px}
.detail .table :is(th,td){padding:9px 12px;white-space:nowrap;overflow-wrap:normal}
.detail .table tr:last-child td{border-bottom:0}
.detail .table td.w-100{min-width:205px;white-space:normal;overflow-wrap:anywhere}
th{font-weight:600}
@media(max-width:850px){
    .summary{grid-template-columns:repeat(2,minmax(0,1fr))}
    .summary>div+div{padding-left:0;border-left:0}
}
@media(max-width:480px){.summary{grid-template-columns:1fr}.total{width:100%}}
</style>
