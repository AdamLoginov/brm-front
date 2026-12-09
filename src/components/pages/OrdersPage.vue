<!-- новый код chat: компактный список заказов договора -->
<template>
    <div class="container-fluid py-3 orders">
        <header class="border rounded-3 bg-white p-3 mb-3 d-flex align-items-center justify-content-between gap-2">
            <h1 class="h5 mb-0">Заказы</h1>
            <RouterLink class="btn btn-primary btn-sm" :to="{name:'order-create',params:{id:route.params.id}}">Создать заказ</RouterLink>
        </header>
        <section class="border rounded-3 bg-white">
            <p v-if="loading || error || !orders.length" class="p-3 m-0 text-secondary" role="status">{{ loading ? 'Загрузка заказов…' : error || 'Заказов пока нет' }}</p>
            <div v-else class="table-responsive">
                <table class="table align-middle mb-0">
                    <thead class="table-light"><tr><th>№</th><th>Наименование</th><th>Статус</th><th>Дата</th><th>Компания</th><th>Email</th><th><span class="visually-hidden">Действия</span></th></tr></thead>
                    <tbody><template v-for="(order,index) in orders" :key="order.ID">
                        <tr><td class="text-nowrap">{{ index+1 }}</td>
                            <td class="name"><button class="btn btn-link p-0 text-start" :aria-expanded="opened===order.ID" @click="toggle(order.ID)">{{ order.message || 'Заказ № '+order.ID }}</button></td>
                            <td><span class="border rounded-pill px-2 text-nowrap" :class="order.is_paid?'text-success':order.status?'text-danger':'text-warning-emphasis'">{{ order.is_paid?'Оплачено':order.status?'Счёт отсутствует':'Ожидание' }}</span></td>
                            <td class="text-nowrap">{{ getOnlyDate(order.CreatedAt) }}</td><td>{{ order.manager_card?.suppliers?.Name || '—' }}</td><td>{{ order.manager_card?.email || '—' }}</td>
                            <td class="text-end"><div class="dropdown">
                                <button class="btn btn-sm px-1" data-bs-toggle="dropdown" data-bs-config='{"popperConfig":{"strategy":"fixed"}}' aria-expanded="false" :aria-label="'Действия с заказом № '+order.ID"><i class="bi bi-three-dots-vertical"></i></button>
                                <ul class="dropdown-menu dropdown-menu-end">
                                    <li><button class="dropdown-item" @click="toggle(order.ID)">Материалы</button></li>
                                    <li v-if="!order.is_paid && !order.status"><button class="dropdown-item" @click="postPaidOrderHandler(index,order.ID)">Оплачено</button></li>
                                    <li v-if="order.status"><RouterLink class="dropdown-item" :to="{name:'order-check',params:{id:order.ID}}">Добавить счёт</RouterLink></li>
                                    <li><RouterLink class="dropdown-item" :to="{name:'order-check',params:{id:order.ID}}">Редактировать</RouterLink></li>
                                </ul>
                            </div></td>
                        </tr>
                        <tr v-if="opened===order.ID"><td colspan="7" class="bg-light p-3">
                            <strong>Материалы</strong>
                            <ul class="list-group list-group-flush mt-1"><li v-for="m in order.materials" :key="m.ID" class="list-group-item px-0 bg-transparent">
                                {{ m.materials?.Name }} · {{ m.quantity }} {{ m.materials?.TypeUnit }} · {{ m.price_order || '—' }} <span v-if="m.comment">· {{ m.comment }}</span>
                            </li></ul>
                            <span v-if="!order.materials?.length">Материалов пока нет</span>
                            <p v-if="order.comment" class="mb-0 mt-2">Комментарий: {{ order.comment }}</p>
                        </td></tr>
                    </template></tbody>
                </table>
            </div>
        </section>
    </div>
</template>
<script setup>
import { useRoute } from 'vue-router';
import api from '../../api';
import { onMounted, ref } from 'vue';
import { formatDate } from '../../utils/date';

const route = useRoute();
const orders = ref([]);
const opened = ref(null);
const loading = ref(true);
const error = ref("");
function toggle(id){opened.value = opened.value===id ? null : id;}

const getOnlyDate = (time) =>{
    try{
        const dateTime = formatDate(time);
        return dateTime.split(" ")[1];
    }catch(err){
        console.log("[Error] ", err);
    }
}

const postPaidOrderHandler = async(index, id) =>{
    try{
        const res = await api.get(`/order/${id}`)
        orders.value[index].is_paid = true;
        console.log(index);
    }catch(err){
        console.log('[Error] ', err);
    }
}

const GetOrdersHandler = async()=>{
    try{
        const res = await api.get(`/agreements/${route.params.id}/orders`);
        orders.value = res.data.reverse();
        console.log(res.data);
    }catch(err){
        error.value = "Не удалось загрузить заказы.";
    }
}

onMounted(async()=>{try{await GetOrdersHandler();}finally{loading.value=false;}});
</script>
<style scoped>
.orders table{font-size:13px}.orders th,.orders td{padding:.55rem .7rem}.orders .name{width:44%;min-width:12rem}.name button{font:inherit;overflow-wrap:anywhere}.orders td{overflow-wrap:anywhere}
</style>
