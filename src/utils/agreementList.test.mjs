// новый код chat: BRM-2, офис участвует в общем поиске, фильтре и счётчике.
import test from 'node:test';
import assert from 'node:assert/strict';
import {filterAgreements,groupAgreements} from './agreementList.js';
const rows=[{ID:1,name:'Офис',status:'Активный',is_office:false},{ID:2,name:'Бюро',number:'42',customer:'Заказчик',address:'Орёл',status:'Активный',is_office:true},{ID:3,name:'Объект',status:'Закончен',is_office:false}];
test('Офис определяется флагом, расположен после обычных карточек',()=>{assert.deepEqual(groupAgreements(rows).map(group=>group.map(row=>row.ID)),[[1,3],[2]]);});
test('Единый поиск и фильтр включают офис',()=>{assert.equal(filterAgreements(rows,'','Активный').length,2);for(const query of ['бюро','42','заказчик','орел'])assert.deepEqual(filterAgreements(rows,query,'').map(row=>row.ID),[2]);assert.deepEqual(filterAgreements(rows,'','Закончен').map(row=>row.ID),[3]);});
test('Разделитель нужен только при двух видимых группах',()=>{assert.equal(groupAgreements(filterAgreements(rows,'Бюро','')).length,1);assert.equal(groupAgreements(rows.filter(row=>row.ID!==2)).length,1);assert.equal(groupAgreements([]).length,0);});
