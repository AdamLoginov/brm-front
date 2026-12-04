<!-- новый код chat: список и печатная форма актов передачи -->
<template>
    <p v-if="error" class="alert alert-danger mt-2" role="alert">{{ error }}</p>
    <template v-if="!detailID">
        <section class="border rounded-3 bg-white p-3 mt-3">
            <header class="d-flex justify-content-between align-items-center gap-2"><h3 class="h5 mb-0">Акты приёма-передачи <small class="text-secondary">{{ filtered.length }}</small></h3>
                <button class="btn btn-primary btn-sm" :disabled="busy" @click="editor={source:null}">Создать акт</button></header>
            <div class="row g-2 mt-2 small"><label class="col-sm-8">Поиск<input v-model.trim="search" type="search" class="form-control form-control-sm" placeholder="Номер, заказчик или основание"></label>
                <label class="col-sm-4">Месяц<input v-model="period" type="month" class="form-control form-control-sm"></label></div>
        </section>
        <div class="border rounded-3 table-responsive mt-3"><table class="table align-middle mb-0"><thead><tr><th>№ акта</th><th>Дата</th><th>Период</th><th>Актов</th><th>Чел.-ч</th><th>Итого, ₽</th><th><span class="visually-hidden">Действия</span></th></tr></thead>
            <tbody><tr v-for="d in filtered" :key="d.id"><td><RouterLink :to="link(d)">{{ d.number }}</RouterLink></td><td>{{ date(d.date) }}</td><td>{{ month(d.period) }}</td><td>{{ d.count }}</td><td>{{ d.hours/100 }}</td><td>{{ money(d.total) }}</td>
                <td class="text-end"><div class="dropdown"><button class="btn p-0" data-bs-toggle="dropdown" data-bs-config='{"popperConfig":{"strategy":"fixed"}}' :disabled="busy" :aria-label="'Действия с актом № '+d.number"><i class="bi bi-three-dots-vertical"></i></button><ul class="dropdown-menu dropdown-menu-end">
                    <li><button class="dropdown-item" @click="edit(d)">Изменить</button></li><li><button class="dropdown-item" @click="download(d)">Скачать Excel</button></li><li><button class="dropdown-item text-danger" @click="remove(d)">Удалить</button></li>
                </ul></div></td></tr></tbody></table><p v-if="!filtered.length" class="p-3 mb-0 text-secondary">{{ busy?'Загрузка…':'Акты не найдены.' }}</p></div>
    </template>
    <template v-else>
        <nav class="d-flex flex-wrap gap-2 my-3"><RouterLink class="btn btn-outline-secondary btn-sm" :to="back">К списку актов передачи</RouterLink>
            <template v-if="detail"><button class="btn btn-outline-primary btn-sm" :disabled="busy" @click="editor={source:detail}">Изменить</button><button class="btn btn-outline-primary btn-sm" :disabled="busy" @click="download(detail)">Скачать Excel</button><button class="btn btn-outline-danger btn-sm" :disabled="busy" @click="remove(detail)">Удалить</button></template>
        </nav>
        <div v-if="detail?.changed" class="alert alert-warning">Исходные акты изменились. <button class="btn btn-warning btn-sm" :disabled="busy" @click="refresh">Обновить из актов</button></div>
        <!-- новый код chat: область печати приложения №12, колонки B:AG -->
        <div v-if="detail" class="paper-scroll" tabindex="0" role="region" aria-label="Предпросмотр акта приёма-передачи">
            <article class="transfer-paper">
                <header class="paper-heading">
                    <div class="paper-appendix">Приложение №12<br>{{ detail.basis }}</div>
                    <h3>Акт выполненных работ № {{ detail.number }} от {{ date(detail.date) }} г.</h3>
                </header>
                <dl class="paper-parties">
                    <template v-for="(label,key) in {contractor:'Исполнитель',customer:'Заказчик',basis:'Основание'}" :key="key">
                        <dt>{{ label }}:</dt><dd>{{ detail[key] }}</dd>
                    </template>
                </dl>
                <table class="paper-lines">
                    <colgroup><col style="width:6.1%"><col style="width:52.3%"><col style="width:9.1%"><col style="width:6.1%"><col style="width:12.2%"><col style="width:14.2%"></colgroup>
                    <thead><tr><th>№</th><th>Наименование работ, услуг</th><th>Кол-во</th><th>Ед.</th><th>Цена</th><th>Сумма</th></tr></thead>
                    <tbody>
                        <tr v-for="(g,i) in groups" :key="g.rate"><td>{{ i+1 }}</td><td>{{ detail.work_description }} за {{ paperPeriod }}</td><td>{{ (g.hours/100).toLocaleString('ru-RU') }}</td><td>чел-час</td><td>{{ money(g.rate) }}</td><td>{{ money(g.labor) }}</td></tr>
                        <tr v-if="detail.materials > 0"><td>{{ groups.length+1 }}</td><td>Материалы подрядчика за {{ paperPeriod }}</td><td></td><td></td><td></td><td>{{ money(detail.materials) }}</td></tr>
                    </tbody>
                    <tfoot><tr><th colspan="5">Итого:</th><td>{{ money(detail.total) }}</td></tr>
                        <tr><th colspan="5">В том числе НДС 22%</th><td>{{ money(detail.vat) }}</td></tr></tfoot>
                </table>
                <div class="paper-summary">Всего оказано услуг на сумму <strong>{{ money(detail.total) }}</strong> руб.</div>
                <p class="paper-words">{{ detail.words }}</p>
                <p class="paper-sources">Акты о приёмке выполненных работ № <template v-for="(a,i) in detail.sources" :key="a.id">{{ i ? ', ' : '' }}<RouterLink :to="{name:'agreement-completed-act',params:{id:agreement,actId:a.id}}">{{ a.number }}</RouterLink></template></p>
                <p class="paper-terms">Вышеперечисленные услуги выполнены полностью и в срок. Заказчик претензий по объему, качеству и срокам оказания услуг не имеет.</p>
                <footer class="paper-signatures">
                    <div v-for="(label,key) in {contractor_signer:'ИСПОЛНИТЕЛЬ',customer_signer:'ЗАКАЗЧИК'}" :key="key">
                        <strong>{{ label }}</strong><div class="signature-line">{{ detail[key] }}</div><small>М.П.</small>
                    </div>
                </footer>
            </article>
        </div>
    </template>
    <TransferActEditor v-if="editor" :agreement-id="agreement" :source="editor.source" @close="editor=null" @saved="saved"/>
</template>
<script setup>
import {computed,ref,watch} from 'vue';
import {useRoute,useRouter} from 'vue-router';
import api from '../../../api';
import {workError} from './workOrderHelpers';
import {downloadAct} from './downloadAct';
import TransferActEditor from './TransferActEditor.vue';
const route=useRoute(),router=useRouter(),agreement=computed(()=>String(route.params.id)),detailID=computed(()=>route.params.transferId);
const base=computed(()=>'/agreements/'+agreement.value+'/work-orders/transfers');
const list=ref([]),detail=ref(null),editor=ref(null),busy=ref(false),error=ref('');
const search=ref(String(route.query.transferSearch || '')),period=ref(String(route.query.transferPeriod || ''));
const query=computed(()=>({tab:'transfers',transferSearch:search.value || undefined,transferPeriod:period.value || undefined}));
watch([search,period],()=>router.replace({query:{...route.query,...query.value}}));
const back=computed(()=>({name:'agreement-documents',params:{id:agreement.value},query:query.value}));
const link=d=>({name:'agreement-transfer',params:{id:agreement.value,transferId:d.id},query:query.value});
const date=v=>v.split('-').reverse().join('.');
const month=p=>new Date(p+'-01T12:00:00').toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
const money=v=>(v/100).toLocaleString('ru-RU',{minimumFractionDigits:2});
const paperPeriod=computed(()=>{
    const [year,monthNumber]=detail.value.period.split('-');
    const monthName=new Intl.DateTimeFormat('ru-RU',{month:'long'}).format(new Date(2000,Number(monthNumber)-1,1));
    return monthName+' '+year+' г.';
});
const filtered=computed(()=>list.value.filter(d=>(!period.value || d.period===period.value) && [d.number,d.customer,d.basis].join(' ').toLowerCase().includes(search.value.toLowerCase())));
const groups=computed(()=>{
    const rates=new Map();
    for(const s of detail.value?.sources || []){
        if(!rates.has(s.rate))rates.set(s.rate,{rate:s.rate,hours:0,labor:0});
        const g=rates.get(s.rate);g.hours+=s.hours;g.labor+=s.labor;
    }
    return [...rates.values()];
});
async function run(action){busy.value=true;error.value='';try{await action();}catch(e){error.value=workError(e);}finally{busy.value=false;}}
let generation=0;
async function load(){
    const seq=++generation,id=detailID.value;
    const {data}=await api.get(base.value+(id?'/'+id:''));
    if(seq!==generation)return;
    if(id)detail.value=data;else list.value=data;
}
watch([agreement,detailID],()=>{detail.value=null;editor.value=null;run(load);},{immediate:true});
function edit(d){run(async()=>{editor.value={source:(await api.get(base.value+'/'+d.id)).data};});}
function saved(){editor.value=null;run(load);}
function refresh(){run(async()=>{await api.post(base.value+'/'+detailID.value+'/refresh',{version:detail.value.version});await load();});}
function download(d){run(()=>downloadAct(base.value,d));}
function remove(d){if(confirm('Удалить акт передачи № '+d.number+'?'))run(async()=>{await api.delete(base.value+'/'+d.id);if(detailID.value)await router.replace(back.value);else await load();});}
</script>
<style scoped>
.table,.dropdown-item{font-size:13px}.table th{background:#f8f9fa}
.paper-scroll {min-width:0;max-width:100%;overflow-x:auto;background:#f6f7f8}
.transfer-paper {box-sizing:border-box;width:100%;min-width:740px;max-width:850px;min-height:880px;margin:auto;padding:16px 12px 64px 2.8%;background:white;color:black;font:9pt/1.26 Arial,sans-serif;overflow-wrap:anywhere}
.paper-appendix {margin-left:auto;width:65%;text-align:right;font:12pt/1.45 "Times New Roman",serif;white-space:pre-line}
.paper-heading h3 {margin:24px 4.4% 8px 0;padding:0 2px 3px;border-bottom:2px solid;font:bold 14pt/1.25 Arial,sans-serif}
.paper-parties {display:grid;grid-template-columns:12.8% 1fr;align-items:center;gap:6px 0;margin:0 0 6px}
.paper-parties dt {font-weight:400}.paper-parties dd {margin:0;padding:3px 0;font-size:10pt;font-weight:700;white-space:pre-line}
.paper-lines {width:100%;border-collapse:collapse;table-layout:fixed;color:black;font:8pt/1.3 Arial,sans-serif}
.paper-lines thead th,.paper-lines tbody td {border:1px solid black;padding:3px;text-align:center;vertical-align:middle}
.paper-lines thead th {background:white;font-size:9pt;height:24px}
.paper-lines tbody td {height:46px}.paper-lines tbody td:nth-child(2){text-align:left;white-space:pre-line}
.paper-lines tfoot th,.paper-lines tfoot td {border:0;padding:2px 2px 0;font-size:9pt;font-weight:700;text-align:right}
.paper-summary {margin:8px 0 0;font-size:8pt}.paper-summary strong {margin:0 8px}
.paper-words,.paper-sources {margin:0;font-weight:700}.paper-sources {margin-top:14px}
.paper-sources a {color:inherit;text-decoration:underline;text-decoration-color:#999}.paper-sources a:hover {color:var(--bs-primary)}
.paper-terms {margin:16px 0;padding-bottom:8px;border-bottom:2px solid}
.paper-signatures {display:grid;grid-template-columns:50% 1fr;gap:9%;font-size:10pt}
.signature-line {min-height:20px;margin-top:12px;border-bottom:1px solid;font-size:9pt;font-weight:700}
.paper-signatures small {display:block;margin-top:12px;font-size:8pt}
</style>
