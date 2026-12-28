const currency = new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB'})
export const money = cents => cents == null ? '—' : currency.format(cents/100)
export const partialHint = 'Учтены только позиции с указанной ценой'
export const statuses = [
    {key:'',label:'Всего заказов',color:'#64748b'},
    {key:'missing',label:'Без счёта',color:'#b42318',bg:'#fce8e6',icon:'file-earmark-x'},
    {key:'waiting',label:'Ожидает оплаты',color:'#856404',bg:'#fff3cd',icon:'clock'},
    {key:'paid',label:'Оплачено',color:'#0a58ca',bg:'#cfe2ff',icon:'check-circle'},
    {key:'received',label:'Получено',color:'#146c43',bg:'#d1e7dd',icon:'box-seam'}
]
export const paymentStatus = o => statuses[o.is_paid ? 3 : o.status ? 1 : 2]
export const statusOf = (o,items=o.materials) => items?.length && items.every(m=>m.received) ? statuses[4] : paymentStatus(o)
export function amounts(items) {
    let count=0, cents=0
    for(const item of items){
        if(item.price_order>0 && item.quantity>0){
            count++
            cents+=Math.round(Math.round(item.price_order*100)*item.quantity)
        }
    }
    return {cents:count ? cents : null,partial:count>0 && count<items.length}
}
export const dateKey = date => [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')
export const dateText = value => value ? value.split('-').reverse().join('.') : '—'
export function summarize(order){
    const items=(order.materials || []).map(m=>({
        ...m,name:m.item_name || m.materials?.Name,unit:m.unit || m.materials?.TypeUnit,
        ...amounts([m])
    }))
    const title='Заказ № '+order.ID
    const supplier=order.supplier_name || order.manager_card?.suppliers?.Name || ''
    const created=order.CreatedAt ? dateKey(new Date(order.CreatedAt)) : ''
    const search=[order.ID,'№ '+order.ID,title,supplier,order.recipient,order.comment,order.message,
        ...items.flatMap(m=>[m.name,m.comment])].join(' ').toLowerCase()
    const supplierID=order.supplier_id || order.manager_card?.supplier_id || order.manager_card?.suppliers?.ID
    const supplierRoute=supplierID && supplier ? {name:'supplier-detail',params:{id:supplierID}} : null
    const dates=items.map(m=>m.delivery_date).filter(Boolean).sort()
    const delivery=dates.length
        ? [...new Set([dates[0],dates.at(-1)])].map(dateText).join(' – ')
        : dateText(order.delivery_date)
    return {order,items,title,supplier,supplierRoute,created,search,delivery,status:statusOf(order),
        receivedCount:items.filter(m=>m.received).length,...amounts(items)}
}
