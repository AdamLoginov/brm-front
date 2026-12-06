<!-- новый код chat: печатная область A:Q акта выполненных работ -->
<template>
    <div class="paper-wrap" tabindex="0" aria-label="Предпросмотр акта выполненных работ">
        <article class="act-paper">
            <header>Приложение № 7<br>к Договору № {{ s.contract }}</header>
            <div class="form-grid">
                <template v-for="(field,i) in parties" :key="field[0]">
                    <span class="party-label" :style="{gridRow:4+i*2}">{{ field[0] }}</span>
                    <strong class="party-value" :class="{'customer-value':i===1}" :style="{gridRow:4+i*2,gridColumn:i<3?'3 / 14':'3 / 13'}"><span>{{ field[1] }}</span></strong>
                    <small class="party-hint" :style="{gridRow:5+i*2}">{{ field[2] }}</small>
                </template>
                <template v-for="(code,i) in codes" :key="i">
                    <span class="code-label" :style="{gridRow:i+1}">{{ code[0] }}</span>
                    <span class="code" :style="{gridRow:i+1}">{{ code[1] }}</span>
                </template>
            </div>
            <div class="title-grid">
                <h3>АКТ № {{ act.number }} за {{ periodTitle }}<br>О ПРИЕМКЕ ВЫПОЛНЕННЫХ РАБОТ</h3>
                <table class="dates"><thead><tr><th rowspan="2">Номер документа</th><th rowspan="2">Дата составления</th><th colspan="2">Отчетный период</th></tr><tr><th>с</th><th>по</th></tr></thead>
                    <tbody><tr><td>{{ act.number }}</td><td>{{ date(s.date) }}</td><td>{{ date(s.from) }}</td><td>{{ date(s.to) }}</td></tr></tbody>
                </table>
            </div>
            <div class="estimate"><div>Смета №</div><div>Основание:</div>
                <div v-for="[label,value,unit] in estimate" :key="label" class="estimate-row"><span>{{ label }}</span><b>{{ value }}</b><span>{{ unit }}</span></div>
            </div>
            <table class="ledger"><colgroup><col v-for="(width,i) in columns" :key="i" :style="{width:width/totalWidth*100+'%'}"></colgroup>
                <thead><tr><th colspan="2">Номер</th><th rowspan="3">Обоснование</th><th rowspan="3">Наименование работ и затрат</th><th rowspan="3">Единица измерения</th><th colspan="2">Количество</th><th colspan="6">Сметная стоимость</th><th rowspan="3">Т/з осн. раб.<br>(на ед./ всего)</th><th rowspan="3">Т/з мех.<br>(на ед./ всего)</th></tr>
                    <tr><th rowspan="2">по порядку</th><th rowspan="2">позиции по смете</th><th rowspan="2">на ед.</th><th rowspan="2">всего</th><th rowspan="2">на единицу измерения</th><th rowspan="2">общая</th><th colspan="4">В том числе</th></tr>
                    <tr><th>Осн.З/п</th><th>Эк.Маш</th><th>З/пМех</th><th>Мат</th></tr>
                    <tr class="indices"><td v-for="i in 15" :key="i">{{ i }}</td></tr>
                </thead>
                <tbody>
                    <template v-for="(sec,i) in s.sections" :key="sec.document_id">
                        <tr><th colspan="15" class="section">Раздел {{ i+1 }}. {{ sectionName(sec.name) }}</th></tr>
                        <tr><td>{{ i+1 }}</td><td></td><td></td><td class="description">{{ sec.works?.join('; ') }}</td><td>чел. час</td><td></td><td>{{ number(sec.hours/100) }}</td><td>{{ money(s.rate) }}</td><td>{{ money(sec.amount) }}</td><td v-for="j in 6" :key="j"></td></tr>
                    </template>
                    <template v-for="group in groups" :key="group.label">
                        <tr><th colspan="15" class="section">{{ group.label }}</th></tr>
                        <tr v-for="(m,i) in group.rows" :key="m.key"><td>{{ group.start+i }}</td><td></td><td>{{ m.number }}</td><td class="description">{{ m.name }} ({{ m.points?.join('; ') }})</td><td>{{ m.unit }}</td><td></td><td>{{ number(m.quantity/1000) }}</td><td>{{ m.price==null?'':money(m.price) }}</td><td>{{ m.price==null?'':money(m.amount) }}</td><td v-for="j in 6" :key="j"></td></tr>
                    </template>
                    <tr v-for="[label,value] in totals" :key="label" class="summary"><th colspan="8">{{ label }}</th><td>{{ value==null?'':money(value) }}</td><td v-for="j in 6" :key="j"></td></tr>
                </tbody>
            </table>
            <section class="signatures"><template v-for="(role,key) in {passed:'Сдал',accepted:'Принял'}" :key="key">
                <!-- новый код chat: пустое место для незаполненной роли, подпись роли только у первого человека -->
                <div v-for="(p,i) in (s.signatures?.[key]?.length ? s.signatures[key] : [null])" :key="i" class="signature"><b>{{ p && i===0 ? role+':' : '' }}</b><span>{{ p?.position }}</span><i></i><strong>{{ p?.name }}</strong></div>
            </template></section>
        </article>
    </div>
</template>

<script setup>
import {computed} from 'vue';
const props=defineProps({act:Object});
const s=computed(()=>props.act.snapshot);
// новый код chat: скрываем служебную подпись группы в печатном названии раздела.
const sectionName=name=>name?.startsWith('Поз. ') ? name : name?.replace(/ · (?:Без позиции|Без блока и позиции)$/u,'');
const number=v=>v.toLocaleString('ru-RU',{maximumFractionDigits:3});
const money=v=>(v/100).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2});
const date=v=>v?.split('-').reverse().join('.');
const periodTitle=computed(()=>{
    const [year,month]=props.act.period.split('-');
    return new Intl.DateTimeFormat('ru-RU',{month:'long'}).format(new Date(2000,Number(month)-1,1))+' '+year+'г.';
});
// новый код chat: ширины граф из шаблона, наименование занимает D:F.
const physical=[9,9.71,14.43,15.43,21.29,10.71,9.71,9.71,9.71,9.71,12.29,9.71,9.71,9.14,9.14,9.14,9.14];
const grid=physical.map(w=>w+'fr').join(' ');
const columns=[...physical.slice(0,3),physical.slice(3,6).reduce((a,b)=>a+b),...physical.slice(6)];
const totalWidth=physical.reduce((a,b)=>a+b);
const contactHint='(организация, адрес, телефон, факс)';
const parties=computed(()=>[
    ['Инвестор','',contactHint],['Заказчик (Генподрядчик)',s.value.customer,contactHint],
    ['Подрядчик (Субподрядчик)','ООО «БайкалРемМонтаж» ИНН 3812085324 КПП 380801001 664025 г. Иркутск, ул. Ленина, стр. 18, оф. 318',contactHint],
    ['Стройка',s.value.construction,'(наименование, адрес)'],['Объект',s.value.object,'(наименование)'],
]);
// новый код chat: дата заключения под номером договора.
const codes=computed(()=>[['','Код'],['Форма по ОКУД','0322005'],[],['по ОКПО'],[],['по ОКПО'],[],['по ОКПО'],[],[],[],[],['Вид деятельности по ОКДП'],['Договор подряда (контракт) · номер',s.value.contract],['дата',date(s.value.contract_date)],['Вид операции']]);
const estimate=computed(()=>[['Сметная стоимость',money(s.value.total),'руб.'],['монтажных работ','','руб.'],['Средства на оплату труда',money(s.value.labor),'руб.'],['Сметная трудоемкость',number(s.value.hours/100),'чел.час']]);
const groups=computed(()=>{
    const rows=s.value.materials||[],customer=rows.filter(m=>!m.is_contractor),contractor=rows.filter(m=>m.is_contractor);
    return [{label:'Материалы заказчика',rows:customer,start:1},{label:'Материалы подрядчика',rows:contractor,start:customer.length+1}].filter(g=>g.rows.length||!rows.length&&g.start===1&&g.rows===customer);
});
const totals=computed(()=>{
    const a=s.value,c=a.contractor_materials||0,split=a.materials?.some(m=>m.is_contractor);
    return [['Итого прямые затраты по акту в текущих ценах'],['Итоги по акту:',a.total],['Итого'],['В том числе:'],[split?'Материалы заказчика':'Материалы',a.material_total-c],...(split?[['Материалы подрядчика',c]]:[]),['ФОТ',a.labor],['ВСЕГО по акту',a.labor+c]];
});
</script>

<style scoped>
/* новый код chat: локальная прокрутка и пропорции альбомной печатной формы */
.paper-wrap{box-sizing:border-box;min-width:0;width:100%;max-width:100%;overflow-x:auto;background:#f4f5f7;padding:12px}
.act-paper{box-sizing:border-box;width:1120px;min-height:792px;margin:0 auto;padding:24px 28px 32px;background:#fff;border:1px solid #dce0e5;color:#111;font:12px/1.22 Arial,sans-serif}
header{text-align:right;font:16px/1.3 "Times New Roman",serif;margin-bottom:10px}
.form-grid,.title-grid,.signature,.estimate-row{display:grid;grid-template-columns:v-bind(grid);align-items:end}
.form-grid{grid-auto-rows:minmax(14px,auto)}
.party-label{grid-column:1/3;font-size:10px}
.party-value,.party-hint{min-width:0;overflow-wrap:anywhere}
.party-value{border-bottom:1px solid;min-height:16px}
/* новый код chat: полный адрес заказчика по центру в предпросмотре и при печати */
.customer-value{text-align:center;white-space:normal;line-height:1.3}
@media print{.customer-value span{display:inline-block;max-width:100mm}}
.party-hint{grid-column:3/13;text-align:center;align-self:start;font-size:9px}
.code-label{grid-column:13/15;text-align:right;font-size:10px;padding-right:3px}
.code-label:empty{visibility:hidden}
.code{grid-column:15/18;align-self:stretch;border:1px solid;border-top:0;text-align:center;overflow-wrap:anywhere}
.code:first-of-type,.code:nth-child(17){border-top:1px solid}
.title-grid{margin:12px 0 18px;align-items:center}
h3{grid-column:4/14;text-align:center;font-size:15px;font-weight:700;margin:0}
.dates{grid-column:14/18}
table{width:100%;border-collapse:collapse;table-layout:fixed;color:#111}
th,td{border:1px solid #111;padding:3px 2px;text-align:center;vertical-align:middle;overflow-wrap:anywhere;background:white}
.dates th,.dates td{font-size:10px;padding:2px 0}
.estimate{margin-bottom:10px}.estimate-row{font-size:11px}.estimate-row span:first-child{grid-column:1/4}.estimate-row b{grid-column:4;text-align:right}.estimate-row span:last-child{padding-left:6px}
.ledger{font-size:10.5px}.ledger th{font-weight:600}.ledger thead th{padding:7px 2px}.indices td{font-size:9px;padding:1px}
.ledger .description,.ledger .section,.summary th{text-align:left}.ledger .description{padding:5px}.ledger .section{padding:4px}.summary th,.summary td{padding:2px;font-weight:bold}
/* новый код chat: линия рукописной подписи занимает I:K, ФИО начинается в L */
.signatures{margin-top:14px}.signature{min-height:26px;gap:0;overflow-wrap:anywhere}.signature b{grid-column:3}.signature span{grid-column:4/6}.signature i{grid-column:9/12;border-bottom:1px solid}.signature strong{grid-column:12/14}
</style>
