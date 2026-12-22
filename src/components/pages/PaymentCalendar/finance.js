export const fmt=n=>n==null?'—':(n/100).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})
export const date=s=>s?.split('-').reverse().join('.')||'—'
export const iso=d=>d.toISOString().slice(0,10)
export const shift=(s,n)=>iso(new Date(Date.parse(s)+86400000*n))
export const period=(m,n)=>iso(new Date(Date.UTC(+m.slice(0,4),+m.slice(5,7)-1+n,1))).slice(0,7)
export const key=p=>p.ID?'p'+p.ID:p.Series+'/'+p.Origin
export const periods={day:'Ежедневно',week:'Еженедельно',month:'Ежемесячно',quarter:'Ежеквартально',year:'Ежегодно'}
export const weekdays=['Вс','Пн','Вт','Ср','Чт','Пт','Сб']
export const lists={Account:'Accounts',Agreement:'Agreements',Category:'Categories',Supplier:'Suppliers',Employee:'Employees',Organization:'Organizations',Type:'Types'}
export const fields={Account:'Счёт',Agreement:'Договор',Category:'Статья',Supplier:'Контрагент',Employee:'Ответственный',Organization:'Организация',Type:'Тип'}
export function cents(v){
 const s=String(v).replace(/\s/g,'').replace(',','.')
 if(!/^-?\d{1,11}(\.\d{1,2})?$/.test(s))throw Error('Введите сумму с точностью до копейки')
 const [whole,part='']=s.replace('-','').split('.')
 return (+whole*100+Number(part.padEnd(2,'0')))*(s.startsWith('-')?-1:1)
}
export function ledger(data,filters){
 const {Today,Accounts,Plans,Payments,Adjustments}=data
 const accepts=(k,v)=>!filters[k]?.length||filters[k].includes(v)
 const accounts=Accounts.filter(a=>accepts('Account',a.ID)&&accepts('Organization',a.Organization))
 const selected=new Set(accounts.map(a=>a.ID))
 const match=p=>['Agreement','Supplier','Employee','Category'].every(k=>accepts(k,p[k]))&&accepts('Type',p.Income?1:2)
 const events=[],rows=[],history=new Map()
 for(const a of Accounts)events.push({d:a.Date,id:a.ID,n:a.Opening})
 for(const a of Adjustments){
  events.push({d:a.Date,id:a.Account,n:a.Target?-a.Amount:a.Amount})
  if(a.Target)events.push({d:a.Date,id:a.Target,n:a.Amount})
 }
 for(const v of Payments){
  if(!history.has(v.Plan))history.set(v.Plan,[])
  history.get(v.Plan).push(v)
 }
 for(const p of Plans){
  const payments=history.get(p.ID)||[]
  const Paid=payments.reduce((n,v)=>n+v.Amount,0)
  const Left=p.Closed?0:p.Amount-Paid
  const Late=Left>0&&p.Date<Today
  const Due=Late?Today:p.Date
  const Status=p.Closed?'Закрыт без оплаты':!Left?'Исполнен':Late?'Просрочен':Paid?'Частично исполнен':'Запланирован'
  const row={...p,Paid,Left,Late,Due,Status,payments}
  const visible=match(p)
  if(visible&&selected.has(p.Account))rows.push(row)
  function movement(d,id,n,planned){
   events.push({d,id,n:p.Income?n:-n,planned,row:visible?row:null})
  }
  for(const v of payments)movement(v.Date,v.Account,v.Amount,false)
  if(Left)movement(Due,p.Account,Left,true)
 }
 const daily=new Map()
 for(const e of events){
  if(!selected.has(e.id))continue
  if(!daily.has(e.d))daily.set(e.d,[])
  daily.get(e.d).push(e)
 }
 const dates=[...daily.keys()].sort()
 function days(start,count){
  const totals=new Map(accounts.map(a=>[a.ID,0]))
  let total=0
  function apply(e){
   total+=e.n
   totals.set(e.id,totals.get(e.id)+e.n)
   if(!Number.isSafeInteger(total)||!Number.isSafeInteger(totals.get(e.id)))throw Error('Превышен предел расчёта баланса')
  }
  for(const date of dates){
   if(date>=start)break
   daily.get(date).forEach(apply)
  }
  return Array.from({length:count},(_,i)=>{
   const d=shift(start,i),open=total,entries=[],flow=[0,0],actual=[0,0]
   for(const e of daily.get(d)||[]){
    apply(e)
    if(!e.row)continue
    const index=e.n>0?0:1
    ;(e.planned?flow:actual)[index]+=Math.abs(e.n)
    entries.push(e)
   }
   return {d,open,entries,flow,actual,total,balances:new Map(totals),late:entries.filter(e=>e.planned&&e.row.Late)}
  })
 }
 function balance(id,end,plan){
  return events.reduce((n,e)=>e.id===id&&e.d<=end&&(plan||!e.planned)?n+e.n:n,0)
 }
 return {rows,accounts,days,balance,match:p=>match(p)&&selected.has(p.Account)}
}
