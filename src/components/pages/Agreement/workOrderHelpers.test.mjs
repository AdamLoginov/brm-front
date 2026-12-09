// --------- новый код chat: точность и отображение количеств
import test from 'node:test';import assert from 'node:assert/strict';import {allocatedWorkHours,quantityText,scaledQuantity,summarizeWorkOrderHours} from './workOrderHelpers.js';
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
// новый код chat: одинаковые номера смен в разных цехах и в разные дни
test('Monthly hours combine days by shift number and keep workshops separate', () => {
    const shifts = [
        {shift: {workshop_id: 10, number: 2, day_id: 1}, worked: 450, distributed: 0},
        {shift: {workshop_id: 2, number: 1, day_id: 1}, worked: 1100, distributed: 800},
        {shift: {workshop_id: 10, number: 1, day_id: 1}, worked: 600, distributed: 400},
        {shift: {workshop_id: 2, number: 1, day_id: 2}, worked: 750, distributed: 525},
    ];
    const {rows: [month, shop2, shop10, emptyShop]} = summarizeWorkOrderHours(shifts, [
        {ID: 10, name: 'Цех 10'}, {ID: 2, name: 'Цех 2'}, {ID: 20, name: 'Цех 20'}
    ]);
    assert.deepEqual(month.shiftNumbers, [1, 2]);
    assert.deepEqual(shop2.shiftNumbers, [1]);
    assert.deepEqual([emptyShop.worked, emptyShop.distributed, emptyShop.shiftNumbers], [0, 0, []]);
    assert.deepEqual([month.worked, month.distributed], [2900, 1725]);
    assert.deepEqual(month.byShift.get(1), {worked: 2450, distributed: 1725});
    assert.deepEqual([shop2.id, shop2.worked, shop2.distributed], [2, 1850, 1325]);
    assert.equal(shop2.byShift.has(2), false);
    assert.deepEqual([shop10.worked, shop10.distributed], [1050, 400]);
    assert.deepEqual(shop10.byShift.get(2), {worked: 450, distributed: 0});
    const empty = summarizeWorkOrderHours([], []);
    assert.deepEqual([empty.rows.length, empty.rows[0].worked, empty.rows[0].distributed, empty.rows[0].shiftNumbers], [1, 0, 0, []]);
});
// --------- конец нового кода chat
