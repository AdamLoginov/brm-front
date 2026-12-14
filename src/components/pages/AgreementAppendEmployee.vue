<template>
  <div class="container-fluid pt-3">
    <div>
        <h4>Добавить сотрудников</h4>
        <hr>
    </div>

    <div v-if="message" class="alert alert-warning">{{ message }}</div>
    <div class="list-group">
        <div v-for="card in cards" :key="card.ID" class="list-group-item d-flex">
            <div class="col-1">
                <input v-model="card.check" :disabled="closed" class="form-check-input" type="checkbox" @change="putAgreementId(card.ID)">
            </div>
            <div class="col-4">{{ card.name }} {{ card.surname }} {{ card.middle_name }}</div>
            <div class="col-4">{{ card.profession }}</div>
        </div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue';
import { isCompletedAgreement } from '../../utils/agreementAccess';
import api from '../../api';
import { useRoute } from 'vue-router';

const route = useRoute();
const agreementId = route.params.id;
const cards = ref(null);
const closed = ref(true), message = ref("");

const putAgreementId= async(id) => {
    try{
        console.log('agreement id')
        console.log(agreementId)
        const answer = reactive(
            {"agreement_id" : parseInt(agreementId, 10)}
        );
        console.log(answer)
        const res = await api.post(`/agreements/employee/${id}/update`, answer)
        console.log(cards.value[id])
    }catch(err){
        message.value = err.response?.data || "Не удалось прикрепить сотрудника";
        const card = cards.value.find(item => item.ID === id);
        if (card) card.check = false;
    }
}

const getEmployeeCardHandler = async() =>{
    try{
        const {data: agreement} = await api.get(`/agreements/${agreementId}`);
        closed.value = isCompletedAgreement(agreement);
        if (closed.value) message.value = 'Нельзя прикрепить сотрудника к завершённому договору';
        const res = await api.get('/employee-options');
        cards.value = res.data;
        cards.value.forEach(item => item.check = item.agreement_id !== agreementId ? false : true);
        console.log('[Employee] ', res.data);
    }catch(err){
        console.log('[Error] ', err);
    }
};

onMounted(getEmployeeCardHandler);

</script>

<style>

</style>