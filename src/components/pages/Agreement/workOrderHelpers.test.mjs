// --------- новый код chat: точность и отображение количеств
import test from 'node:test';import assert from 'node:assert/strict';import {allocatedWorkHours,quantityText,scaledQuantity} from './workOrderHelpers.js';
test('Fixed point quantities preserve hundredths and thousandths',()=>{
    for(const [text,digits,value] of [['0,125',3,125],['1.25',3,1250],['12.5',2,1250],['10',3,10000],['0',2,0]]){assert.equal(scaledQuantity(text,digits),value);assert.equal(scaledQuantity(quantityText(value,digits),digits),value);}
    for(const text of ['','-1','NaN','1e3','1.2345','1.'])assert.equal(scaledQuantity(text,3),null);
});
// --------- конец нового кода chat

// --------- новый код chat: распределение часов сохранённых и редактируемых работ
test('Allocated hours exclude flagged work and sum hundredths across the other tasks', () => {
    const tasks = [
        {hours_hundredths: 350},
        {hours_hundredths: 125, accounted: false},
        {hours_hundredths: 200, accounted: true},
        {hours_not_specified: true},
    ];
    assert.equal(allocatedWorkHours(tasks), 475);
    tasks[2].accounted = false;
    assert.equal(allocatedWorkHours(tasks), 675);
    assert.equal(allocatedWorkHours([]), 0);
});

test('Draft tasks use the same flag rule before saving the shift', () => {
    const tasks = [{hours: '2,25'}, {hours: ''}, {hours: '4', accounted: true}];
    assert.equal(allocatedWorkHours(tasks, task => scaledQuantity(task.hours)), 225);
});
// --------- конец нового кода chat
