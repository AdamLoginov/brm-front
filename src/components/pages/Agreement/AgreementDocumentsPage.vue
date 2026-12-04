<!-- новый код chat: раздел документов выбранного договора -->
<template>
    <section class="border rounded-3 bg-white p-3" aria-labelledby="agreement-documents-title">
        <h2 id="agreement-documents-title" class="h5 mb-2">Документы</h2>
        <!-- новый код chat: выбор вида документа внутри договора -->
        <div class="nav nav-tabs" role="group" aria-label="Виды документов">
            <button v-for="tab in tabs" :key="tab" type="button" class="nav-link"
                :class="{active: selected === tab, 'ms-auto': tab === 'Подписанты'}" :aria-pressed="selected === tab"
                @click="selectTab(tab)">{{ tab }}</button>
        </div>
        <section :key="selected" :aria-label="selected">
            <WorkStatementDocuments v-if="selected === tabs[0]" :key="$route.params.id" :agreement-id="$route.params.id" />
            <WorkStatementSigners v-if="selected === 'Подписанты'" :key="$route.params.id" :agreement-id="$route.params.id" />
            <CompletedWorkActs v-if="selected === tabs[1]" :key="$route.params.id" :agreement-id="$route.params.id" />
            <ActSignerSettings v-if="selected === tabs[4]" :key="$route.params.id" :agreement-id="$route.params.id" />
        </section>
    </section>
</template>

<script setup>
import { ref,watch } from 'vue';
import {useRoute,useRouter} from 'vue-router';
import WorkStatementDocuments from './WorkStatementDocuments.vue'; // новый код chat
import WorkStatementSigners from './WorkStatementSigners.vue'; // новый код chat
import CompletedWorkActs from './CompletedWorkActs.vue'; // новый код chat
import ActSignerSettings from './ActSignerSettings.vue';

const tabs = ['Ведомости объёмов работ', 'Акты выполненных работ', 'Акт приёма-передачи выполненных работ', 'Подписанты', 'Подписанты актов выполненных работ'];
const selected = ref(tabs[0]);
// новый код chat: прямой возврат на вкладку актов
const route=useRoute(),router=useRouter();
watch(()=>route.query.tab,value=>{
    if(value==='acts')selected.value=tabs[1];
    else if(selected.value===tabs[1])selected.value=tabs[0];
},{immediate:true});
function selectTab(tab){
    selected.value=tab;
    if(tab===tabs[1] || route.query.tab==='acts'){
        router.replace({query:{...route.query,tab:tab===tabs[1]?'acts':undefined}});
    }
}
</script>
