<!-- новый код chat: просмотр сохранённого акта и предпросмотр тех же данных -->
<template>
    <div class="paper-wrap"><article class="act-paper">
        <div class="text-end">Приложение № 7<br>к Договору № {{ s.contract }}</div>
        <p class="text-end small">Форма по ОКУД 0322005</p>
        <dl><dt>Инвестор</dt><dd></dd><dt>Заказчик (Генподрядчик)</dt><dd>{{ s.customer }}</dd>
            <dt>Подрядчик (Субподрядчик)</dt><dd>ООО «БайкалРемМонтаж»</dd>
            <dt>Стройка</dt><dd>{{ s.construction }}</dd><dt>Объект</dt><dd>{{ s.object }}</dd>
        </dl>
        <h3>АКТ № {{ act.number }} за {{ periodTitle }}<br>О ПРИЁМКЕ ВЫПОЛНЕННЫХ РАБОТ</h3>
        <p class="text-center">Дата составления {{ date(s.date) }} · Отчётный период {{ date(s.from) }} — {{ date(s.to) }}</p>
        <dl><dt>Сметная стоимость</dt><dd>{{ money(s.total) }} ₽</dd><dt>Средства на оплату труда</dt><dd>{{ money(s.labor) }} ₽</dd>
            <dt>Сметная трудоёмкость</dt><dd>{{ number(s.hours/100) }} чел. ч</dd></dl>
        <table><thead>
            <tr><th colspan="2">Номер</th><th rowspan="3">Обоснование</th><th rowspan="3">Наименование работ и затрат</th><th rowspan="3">Единица измерения</th><th colspan="2">Количество</th><th colspan="6">Сметная стоимость</th><th rowspan="3">Т/з осн. раб.</th><th rowspan="3">Т/з мех.</th></tr>
            <tr><th rowspan="2">По порядку</th><th rowspan="2">Позиции по смете</th><th rowspan="2">На ед.</th><th rowspan="2">Всего</th><th rowspan="2">На единицу измерения</th><th rowspan="2">Всего</th><th colspan="4">В том числе</th></tr>
            <tr><th>Осн. з/п</th><th>Экс. маш.</th><th>З/п мех.</th><th>Мат.</th></tr>
            <tr><td v-for="i in 15" :key="i">{{ i }}</td></tr></thead>
            <tbody><template v-for="(sec,i) in s.sections" :key="sec.document_id">
                <tr><th colspan="15">Раздел {{ i+1 }}. {{ sec.name }}</th></tr>
                <tr><td>{{ i+1 }}</td><td></td><td></td><td>{{ sec.works?.join('; ') }}</td><td>чел. час</td><td></td><td>{{ number(sec.hours/100) }}</td><td>{{ money(s.rate) }}</td><td>{{ money(sec.amount) }}</td><td v-for="j in 6" :key="j"></td></tr>
            </template><!-- новый код chat: разделы материалов по владельцу -->
            <template v-for="group in materialGroups" :key="group.label"><tr><th colspan="15">{{ group.label }}</th></tr>
                <tr v-for="(m,i) in group.rows" :key="m.key"><td>{{ i+1 }}</td><td></td><td>{{ m.number }}</td><td>{{ m.name }} ({{ m.points.join('; ') }})</td><td>{{ m.unit }}</td><td></td><td>{{ number(m.quantity/1000) }}</td><td>{{ m.price==null?'':money(m.price) }}</td><td>{{ m.price==null?'':money(m.amount) }}</td><td v-for="j in 6" :key="j"></td></tr>
                </template>
                <tr v-for="[label,value] in [['Итоги по акту',s.total],['Материалы заказчика',s.material_total-contractor],['Материалы подрядчика',contractor],['ФОТ',s.labor],['ВСЕГО по акту',s.labor+contractor]]" :key="label"><th colspan="8">{{ label }}</th><td>{{ money(value) }}</td><td colspan="6"></td></tr>
            </tbody></table>
        <section v-for="(role,key) in {passed:'Сдал',accepted:'Принял'}" :key="key" class="mt-3">
            <div v-for="(sig,i) in s.signatures?.[key]" :key="i" class="signature"><strong>{{ role }}</strong><span>{{ sig.position }}</span><span>{{ sig.name }}</span></div>
        </section>
    </article></div>
</template>
<script setup>
import {computed} from 'vue';
const props=defineProps({act:Object});const s=computed(()=>props.act.snapshot);
const contractor=computed(()=>s.value.contractor_materials || 0);
const materialGroups=computed(()=>[false,true].map(owner=>({label:owner?'Материалы подрядчика':'Материалы заказчика',rows:(s.value.materials||[]).filter(m=>Boolean(m.is_contractor)===owner)})).filter(g=>g.rows.length));
const date=v=>v?.split('-').reverse().join('.');
// новый код chat: заголовок по отчётному месяцу акта
const periodTitle=computed(()=>{
    const [year,month]=props.act.period.split('-');
    const monthName=new Intl.DateTimeFormat('ru-RU',{month:'long'}).format(new Date(2000,Number(month)-1,1));
    return monthName+' '+year+'г.';
});
const number=v=>v.toLocaleString('ru-RU',{maximumFractionDigits:3});
const money=v=>(v/100).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2});
</script>
<style scoped>
.paper-wrap{padding:1rem;background:#f5f6f8;overflow:auto}.act-paper{max-width:1000px;min-width:600px;background:white;border:1px solid #dce0e5;margin:auto;padding:clamp(1rem,3vw,2.5rem);color:#161616;font-size:13px}
h3{text-align:center;font-size:17px;font-weight:700;margin:1.5rem 0 .4rem}dl{display:grid;grid-template-columns:max-content 1fr;gap:4px 12px}dd{border-bottom:1px solid #aaa;margin:0}table{width:100%;border-collapse:collapse;font-size:12px}td,th{border:1px solid #777;padding:4px}thead th{text-align:center}.signature{display:grid;grid-template-columns:65px 1fr 30%;gap:12px;margin:.4rem 0}.signature span{border-bottom:1px solid #777}
</style>
