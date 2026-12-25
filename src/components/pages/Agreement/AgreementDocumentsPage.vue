<!-- новый код chat: раздел документов выбранного договора -->
<template>
    <section class="border rounded-3 bg-white p-3" aria-labelledby="agreement-documents-title">
        <!-- новый код chat: настройки подписантов и переключатель документов -->
        <header class="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
            <h2 id="agreement-documents-title" class="h5 mb-0">Выполнение</h2>
            <div class="dropdown">
                <button type="button" class="btn btn-sm btn-outline-secondary dropdown-toggle signer-toggle"
                    :class="{active: signerSettingsOpen}" data-bs-toggle="dropdown" aria-expanded="false">
                    <i class="bi bi-gear me-1" aria-hidden="true"></i>Подписанты
                </button>
                <ul class="dropdown-menu dropdown-menu-end">
                    <li v-for="item in signerOptions" :key="item.tab">
                        <button type="button" class="dropdown-item small" :class="{active: selected === item.tab}"
                            :aria-current="selected === item.tab ? 'true' : undefined" @click="selectTab(item.tab)">{{ item.label }}</button>
                    </li>
                </ul>
            </div>
        </header>
        <div class="document-segments d-none d-md-inline-flex" role="group" aria-label="Виды документов">
            <button v-for="tab in documentTabs" :key="tab" type="button" class="document-segment"
                :aria-pressed="selected === tab" @click="selectTab(tab)">{{ tab }}</button>
        </div>
        <select class="form-select form-select-sm d-md-none document-select" aria-label="Вид документа"
            :value="signerSettingsOpen ? '' : selected" @change="selectTab($event.target.value)">
            <option v-if="signerSettingsOpen" value="" disabled>Выберите вид документа</option>
            <option v-for="tab in documentTabs" :key="tab" :value="tab">{{ tab }}</option>
        </select>
        <section :key="selected" :aria-label="selected">
            <WorkStatementDocuments v-if="selected === tabs[0]" :key="$route.params.id" :agreement-id="$route.params.id" />
            <WorkStatementSigners v-if="selected === 'Подписанты'" :key="$route.params.id" :agreement-id="$route.params.id" />
            <CompletedWorkActs v-if="selected === tabs[1]" :key="$route.params.id" :agreement-id="$route.params.id" />
            <TransferActs v-if="selected === tabs[2]" :key="$route.params.id" />
            <ActSignerSettings v-if="selected === tabs[4]" :key="$route.params.id" :agreement-id="$route.params.id" />
            <TransferSignerSettings v-if="selected === tabs[5]" :key="$route.params.id" :agreement-id="$route.params.id" />
        </section>
    </section>
</template>

<script setup>
import { computed,ref,watch } from 'vue';
import {useRoute,useRouter} from 'vue-router';
import WorkStatementDocuments from './WorkStatementDocuments.vue'; // новый код chat
import WorkStatementSigners from './WorkStatementSigners.vue'; // новый код chat
import CompletedWorkActs from './CompletedWorkActs.vue'; // новый код chat
import TransferActs from './TransferActs.vue'; // новый код chat
import ActSignerSettings from './ActSignerSettings.vue';
import TransferSignerSettings from './TransferSignerSettings.vue'; // новый код chat

const tabs = ['Ведомости объёмов', 'Акты выполненных работ', 'Акты приёма-передачи', 'Подписанты', 'Подписанты актов выполненных работ', 'Подписанты актов приёма-передачи'];
const documentTabs = tabs.slice(0,3);
const signerOptions = [{tab:tabs[3],label:'Для ведомостей объёмов'},{tab:tabs[4],label:'Для актов выполненных работ'},{tab:tabs[5],label:'Для актов приёма-передачи'}];
const selected = ref(tabs[0]);
const signerSettingsOpen = computed(()=>!documentTabs.includes(selected.value));
// новый код chat: прямой возврат на вкладку актов
const route=useRoute(),router=useRouter();
watch(()=>route.query.tab,value=>{
    if(value==='acts')selected.value=tabs[1];
    else if(value==='transfers')selected.value=tabs[2];
    else if([tabs[1],tabs[2]].includes(selected.value))selected.value=tabs[0];
},{immediate:true});
function selectTab(tab){
    selected.value=tab;
    if([tabs[1],tabs[2]].includes(tab) || route.query.tab){
        router.replace({query:{...route.query,tab:tab===tabs[1]?'acts':tab===tabs[2]?'transfers':undefined}});
    }
}
</script>

<style scoped>
.document-segments {background:#f8f9fa;border-radius:8px;padding:3px;max-width:100%}
.document-segment {background:transparent;border:1px solid transparent;border-radius:5px;padding:3px 10px;min-height:28px;color:var(--bs-body-color);font-size:13px;font-weight:400}
.document-segment[aria-pressed="true"] {background:#fff;border-color:var(--bs-border-color);font-weight:600}
.document-segment:focus-visible {outline:2px solid var(--bs-primary);outline-offset:-2px}
.signer-toggle,.document-select {font-size:13px}
.document-select {width:auto;max-width:100%}
</style>
