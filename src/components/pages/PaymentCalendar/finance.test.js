import test from 'node:test'
import assert from 'node:assert/strict'
import {ledger,cents} from './finance.js'

test('Копейки и ввод',()=>{
 assert.equal(cents('1 234,56'),123456)
 assert.throws(()=>cents('0,001'))
})
const accounts=[{ID:1,Opening:50000,Date:'2024-01-01'},{ID:2,Opening:0,Date:'2024-01-01'}]
const data={Today:'2024-02-01',Accounts:accounts,Plans:[
 {ID:1,Account:1,Agreement:2,Income:false,Date:'2024-01-15',Amount:70000},
 {ID:2,Account:2,Agreement:3,Income:true,Date:'2024-02-02',Amount:40000}
],Payments:[{Plan:1,Date:'2024-01-16',Account:1,Amount:15000}],
 Adjustments:[{Account:1,Target:2,Date:'2024-01-29',Amount:5000}]}
test('Частичное исполнение, просрочка, переход месяца и кассовый разрыв',()=>{
 const b=ledger(data,{})
 const [jan,feb,next]=b.days('2024-01-31',3)
 assert.equal(jan.total,35000)
 assert.equal(feb.open,jan.total)
 assert.deepEqual(feb.flow,[0,55000])
 assert.equal(feb.total,-20000)
 assert.equal(feb.late[0].row.Date,'2024-01-15')
 assert.equal(next.total,20000)
 assert.equal(b.days('2024-02-02',1)[0].total,next.total)
})
test('Перевод и фильтрация договора не искажают остаток',()=>{
 const b=ledger(data,{Agreement:[3]})
 assert.equal(b.balance(1,data.Today,false),30000)
 assert.equal(b.balance(2,data.Today,false),5000)
 assert.deepEqual(b.days('2024-01-29',1)[0].flow,[0,0])
 assert.equal(b.days(data.Today,1)[0].total,-20000)
 assert.equal(b.rows.length,1)
})
